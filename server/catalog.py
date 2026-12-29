"""Index public HTML entry points from the configured Nginx sites. No port scanning."""
from html import unescape
from http.client import HTTPConnection, HTTPException
import json
import os
from pathlib import Path
import re
import ssl
import time

CONFIG = Path('/etc/meowmemo/catalog.json')
OUTPUT = Path('/var/lib/meowmemo/projects.json')
ROUTE = re.compile(r'^\s*location\s+(?:[=^~]+\s+)?(/(?:[\w-]+/)*[\w-]*)\s*\{', re.M)
SKIP = {'admin', 'api', 'assets', 'images', 'uploads', 'static', 'internal', 'private',
        'manage', 'dashboard', 'login', 'console', 'backend', 'backup', 'debug', 'auth'}


def routes(file):
    source = re.sub(r'#.*', '', Path(file).read_text())
    for path in ROUTE.findall(source):
        if not SKIP.intersection(path.casefold().split('/')):
            yield path.rstrip('/') + '/'
    for snippet in re.findall(r'^\s*include\s+(/etc/nginx/snippets/[\w.-]+\.conf);', source, re.M):
        if os.access(snippet, os.R_OK):
            yield from routes(snippet)


def read_title(host, scheme, path):
    # Only local requests. Do not follow redirects or send cookies.
    tls = scheme == 'https'
    conn = HTTPConnection('127.0.0.1', 443 if tls else 80, timeout=3)
    try:
        conn.connect()
        if tls:
            conn.sock = ssl.create_default_context().wrap_socket(conn.sock, server_hostname=host)
        conn.request('GET', path, headers={'Host': host, 'Range': 'bytes=0-16383'})
        response = conn.getresponse()
        if response.status not in (200, 206) or response.headers.get_content_type() != 'text/html':
            return ''
        text = response.read(16384).decode('utf8', 'replace')
        title = re.search(r'<title\b[^>]*>([^<]+)</title>', text, re.I)
        return ' '.join(unescape(title[1]).split())[:80] if title else ''
    finally:
        conn.close()


def main():
    cfg = json.loads(CONFIG.read_text())
    host = cfg['host']
    projects = {}
    failures = 0
    for scheme, site in cfg['sites'].items():
        for path in sorted(set(routes(site))):
            if path in projects or path in cfg.get('exclude', []):
                continue
            try:
                title = read_title(host, scheme, path)
            except (OSError, HTTPException):
                failures += 1
                continue
            if not title:
                continue
            meta = cfg['labels'].get(path, {})
            projects[path] = dict(url=f'{scheme}://{host}{path}', name=meta.get('name', title),
                                  description=meta.get('description', title), tags=meta.get('tags', []))
    if not projects or failures:
        raise RuntimeError('Incomplete discovery. Keeping the previous catalog.')
    body = dict(generatedAt=int(time.time() * 1000), projects=list(projects.values()))
    tmp = OUTPUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(body, ensure_ascii=False))
    tmp.chmod(0o640)
    tmp.replace(OUTPUT)
    print(f'Indexed {len(projects)} HTML projects')


if __name__ == '__main__':
    main()
