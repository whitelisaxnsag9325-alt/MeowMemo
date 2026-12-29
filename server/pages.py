"""On-demand public Pages index. One serial worker behind the paired Nginx location."""
import json
import math
import os
import socket
from http.client import HTTPSConnection, HTTPException
from http.server import BaseHTTPRequestHandler
from socketserver import UnixStreamServer
import time

OWNER = 'whitelisaxnsag9325-alt'
INTERVAL = 40
RESERVE = 5


class Pages:
    def __init__(self):
        self.ready = 0
        self.checked = 0
        self.repos = []
        self.etag = None
        self.failed = False
        self.slow = False
        self.failures = 0

    def pace(self, resp, page):
        now = time.time()
        remaining = int(resp.getheader('x-ratelimit-remaining', '60'))
        reset = int(resp.getheader('x-ratelimit-reset', '0'))
        delay = INTERVAL
        if remaining <= RESERVE:
            delay = max(delay, reset - now + 2 if reset else 300)
        elif remaining <= 18 * page:
            delay = max(delay, math.ceil((reset - now + 2) * page / (remaining - RESERVE)))
        if resp.status in (403, 429):
            retry = int(resp.getheader('retry-after', '0'))
            delay = max(delay, retry or min(3600, 300 * 2 ** min(self.failures, 4)))
        self.slow = delay > INTERVAL
        self.ready = max(self.ready, now + delay)
        return remaining

    def load(self):
        headers = {'User-Agent': 'MeowMemo-pages', 'Accept': 'application/vnd.github+json'}
        if self.etag:
            headers['If-None-Match'] = self.etag
        conn = HTTPSConnection('api.github.com', timeout=5)
        try:
            repos = []
            page = 1
            while True:
                conn.request('GET', f'/users/{OWNER}/repos?type=owner&per_page=100&page={page}',
                             headers=headers)
                resp = conn.getresponse()
                remaining = self.pace(resp, page)
                if self.etag and resp.status == 304:
                    return
                if resp.status != 200:
                    raise ValueError('API unavailable')
                rows = json.loads(resp.read())
                if not isinstance(rows, list):
                    raise ValueError('Invalid data')
                for row in rows:
                    if row['private'] is False and row['has_pages'] and row['owner']['login'].lower() == OWNER:
                        repos.append({'name': row['name'], 'description': (row.get('description') or '')[:240]})
                if len(rows) < 100:
                    self.repos = repos
                    self.etag = resp.getheader('etag') if page == 1 else None
                    return
                if remaining <= RESERVE:
                    raise ValueError('Insufficient budget for pagination')
                page += 1
        finally:
            conn.close()

    def snapshot(self):
        if time.time() >= self.ready:
            self.ready = time.time() + INTERVAL
            try:
                self.load()
                self.checked = int(time.time() * 1000)
                self.failures = 0
                self.failed = False
            except (ValueError, OSError, KeyError, TypeError, HTTPException):
                self.failed = True
                self.failures += 1
                self.ready = max(self.ready, time.time() + min(300, 20 * 2 ** min(self.failures, 4)))
        return dict(owner=OWNER, repos=self.repos, checked=self.checked, stale=self.failed,
                    slow=self.slow, retryMs=max(1000, math.ceil((self.ready - time.time()) * 1000)))


index = Pages()


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] != '/':
            self.send_error(404)
            return
        payload = json.dumps(index.snapshot()).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    if int(os.environ.get('LISTEN_FDS', 0)) != 1 or int(os.environ.get('LISTEN_PID', 0)) != os.getpid():
        raise RuntimeError('Requires systemd socket activation')
    with UnixStreamServer('', Handler, bind_and_activate=False) as server:
        server.socket.close()
        server.socket = socket.socket(fileno=3)
        server.serve_forever()
