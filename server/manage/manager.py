"""MeowMemo private manager. One serial worker behind the HTTPS-only Nginx route."""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import signal
import socket
import sqlite3
import subprocess
import tempfile
import time
import zipfile
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from socketserver import UnixStreamServer
from urllib.parse import parse_qs, quote, urlencode, urlsplit

import requests
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

ROOT = Path(__file__).parent
DATA = Path('/var/lib/meowmemo-manager')
FLAGS = Path('/var/lib/meowmemo-gates')
CONFIG = Path('/etc/meowmemo/manager.json')
PREFIX = '/meowmemo/manage/'
ADMIN = {'administration': 'write', 'pages': 'write'}
PERMISSIONS = {**ADMIN, 'contents': 'read'}
APP = DATA / 'app.json'
LOG = DATA / 'history'
TRUST_SECONDS = 30 * 24 * 60 * 60
DELETIONS = ('remove', 'erase')
flows, prompts = {}, {}


class Error(Exception):
    pass


def check(ok, msg='操作条件已变化，请刷新后重试。'):
    if not ok:
        raise Error(msg)


def save(path, obj):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj, ensure_ascii=False))
    tmp.replace(path)


def read(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode()


def jwt(app):
    now = int(time.time())
    header = b64(b'{"alg":"RS256","typ":"JWT"}')
    payload = b64(json.dumps(dict(iat=now-60, exp=now+500, iss=app['id'])).encode())
    text = (header + '.' + payload).encode()
    key = serialization.load_pem_private_key(app['pem'].encode(), password=None)
    return text.decode() + '.' + b64(key.sign(text, padding.PKCS1v15(), hashes.SHA256()))


def github(path, token='', method='GET', body=None, missing=False):
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'MeowMemo-Manager'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    url = 'https://api.github.com' + path
    if path == '/login/oauth/access_token':
        url = 'https://github.com' + path
        headers['Accept'] = 'application/json'
    for attempt in range(2):
        try:
            response = requests.request(method, url, json=body, headers=headers,
                                        timeout=(8, 15), allow_redirects=False)
            break
        except requests.ConnectTimeout:
            if attempt:
                raise Error('连接 GitHub 超时，请稍后重试。')
        except requests.RequestException:
            raise Error('GitHub 连接中断，请刷新确认状态。')
    if missing and response.status_code == 404:
        return None
    check(200 <= response.status_code < 300,
          f'GitHub 返回 {response.status_code}，请检查安装权限和项目状态。')
    return response.json() if response.content else {}


def owner(obj):
    return obj['id'] == cfg['uid'] and obj['login'].lower() == cfg['owner'].lower()


def installation(app):
    item = github('/users/' + cfg['owner'] + '/installation', jwt(app), missing=True)
    if item:
        check(owner(item['account']) and not item.get('suspended_at'), '请检查 GitHub App 安装账号与状态。')
        check(item['repository_selection'] == 'all', '请在安装设置中选择 All repositories。')
        check(all(item['permissions'].get(k) == v for k, v in PERMISSIONS.items()), '请检查 GitHub App 权限。')
    return item


def start(sid='', deletion=False):
    previous = fingerprint(sid)
    if deletion:
        check(device(previous).get('role') == 'owner', '请重新登录。')
    state, binding, verifier = [secrets.token_urlsafe(32) for _ in range(3)]
    app = read(APP)
    name = 'MeowMemo-' + secrets.token_hex(6)
    flows[state] = (time.time()+600, binding, verifier, name, bool(app), previous, deletion)
    if not app:
        manifest = dict(name=name, url='https://'+cfg['owner']+'.github.io/MeowMemo/', public=False,
                        hook_attributes={'url': BASE+'webhook', 'active': False},
                        redirect_url=BASE+'created', setup_url=BASE+'installed',
                        callback_urls=[BASE+'login'], default_permissions=PERMISSIONS)
        return binding, dict(url='https://github.com/settings/apps/new?state='+state, manifest=manifest)
    query = urlencode(dict(client_id=app['client_id'], redirect_uri=BASE+'login', state=state,
                           **({'prompt': 'select_account'} if deletion else {'login': cfg['owner']}),
                           code_challenge_method='S256',
                           code_challenge=b64(hashlib.sha256(verifier.encode()).digest())))
    return binding, dict(url='https://github.com/login/oauth/authorize?'+query)


def login_link(status, sid, current):
    # Prepare a regular same-tab link, without replacing another tab's pending verification.
    if not status['ready'] or status['role'] or any(flow[1] == current for flow in flows.values()):
        return None
    binding, link = start(sid)
    status['loginUrl'] = link['url']
    return ('flow', binding)


def callback(path, query, binding):
    state = query.get('state', [''])[0]
    flow = flows.get(state)
    check(flow and flow[0] > time.time() and flow[1] == binding, '授权已过期，请在同一个浏览器重试。')
    _, _, verifier, name, login, previous, deletion = flows.pop(state)
    code = query.get('code', [''])[0]
    check(re.fullmatch('[a-zA-Z0-9_-]{8,256}', code), '未收到授权，请重试。')
    if path == 'created':
        check(not login and not APP.exists())
        app = github('/app-manifests/'+code+'/conversions', method='POST')
        check(owner(app['owner']) and app['name'] == name and re.fullmatch(r'[\w-]+', app['slug']),
              '请使用指定的 GitHub 账号创建应用。')
        verified = github('/app', jwt(app))
        check(owner(verified['owner']) and verified['id'] == app['id'])
        save(APP, {k: app[k] for k in ('slug', 'pem', 'id', 'client_id', 'client_secret')})
        return install_link(), None
    check(login)
    app = read(APP)
    token = github('/login/oauth/access_token', method='POST', body=dict(
        client_id=app['client_id'], client_secret=app['client_secret'], code=code,
        redirect_uri=BASE+'login', code_verifier=verifier)).get('access_token')
    check(token and owner(github('/user', token)), '仅允许项目所有者登录。')
    # The Strict session cookie is not sent on the cross-site OAuth redirect.
    # The single-use flow binds the browser to the session that started verification.
    return BASE + ('#verified' if deletion else ''), session('owner', previous, deletion)


def install_link():
    return 'https://github.com/apps/' + read(APP)['slug'] + '/installations/new'


def fingerprint(value):
    return hashlib.sha256(value.encode()).hexdigest()


def principal(role):
    if role == 'cloud':
        return fingerprint(cfg['digest'])
    return str(cfg['uid']) + '/' + str(read(APP, {}).get('id'))


def devices():
    # One serial worker. Only digests of random cookies are stored on disk.
    path = DATA / 'devices.json'
    items = read(path, {})
    valid = {k: v for k, v in items.items() if v['until'] > time.time()
             and v['principal'] == principal(v['role'])}
    if len(items) != len(valid):
        save(path, valid)
    return valid


def device(digest):
    return devices().get(digest, {})


def session(role, previous=None, deletion=False):
    items = devices()
    if deletion:
        check(items.get(previous, {}).get('role') == role, '请重新登录。')
    items.pop(previous, None)
    key = secrets.token_urlsafe(32)
    until = int(time.time()) + TRUST_SECONDS
    items[fingerprint(key)] = dict(role=role, principal=principal(role), until=until,
                                   deleteUntil=until if deletion else 0)
    save(DATA / 'devices.json', items)
    return key


def revoke(digest, method):
    items = devices()
    if method == 'logoutAll':
        check(items.get(digest, {}).get('role') == 'owner')
        items.clear()
        flows.clear()
        prompts.clear()
    else:
        if method == 'forgetDeletion':
            check(digest in items)
            items[digest]['deleteUntil'] = 0
        else:
            items.pop(digest, None)
        for state, flow in list(flows.items()):
            if flow[5] == digest:
                del flows[state]
        for nonce, prompt in list(prompts.items()):
            if prompt[1] == digest:
                del prompts[nonce]
    save(DATA / 'devices.json', items)


def token_for(repo, permissions):
    app = read(APP)
    ins = installation(app)
    check(ins, '请先安装 GitHub App。')
    return github(f"/app/installations/{ins['id']}/access_tokens", jwt(app), 'POST',
                  dict(repository_ids=[repo['id']], permissions=permissions))['token']


def gh_project(r):
    name = r['name']
    check(owner(r['owner']) and re.fullmatch(r'[A-Za-z0-9_.-]+', name) and name not in ('.', '..')
          and not r['private'] and not r['archived'] and not r['fork'])
    rid = str(int(r['id']))
    protected = r['id'] == cfg['self'] or name.lower() == 'meowmemo'
    saved = read(DATA / (rid+'.json'), {})
    check(r['has_pages'] or saved.get('name') == name)
    return dict(id='g'+rid, name=name, url='https://github.com/'+cfg['owner']+'/'+name,
                status='protected' if protected else 'live' if r['has_pages'] else saved['status'])


def repositories():
    app = read(APP)
    ins = installation(app)
    if not ins:
        return None
    # Only list metadata. Never send installation tokens to a client.
    token = github(f"/app/installations/{ins['id']}/access_tokens", jwt(app), 'POST',
                   {'permissions': {'metadata': 'read'}})['token']
    rows = []
    for page in range(1, 101):
        batch = github(f'/installation/repositories?per_page=100&page={page}', token)['repositories']
        for repo in batch:
            try:
                rows.append(gh_project(repo))
            except Error:
                continue
        if len(batch) < 100:
            break
    return rows


def cloud_project(row):
    key = row['id']
    status = 'removed' if (FLAGS / (key+'.gone')).exists() else 'paused' if (
        FLAGS / (key+'.off')).exists() else 'live'
    return dict(id=key, name=row['name'], url=row['url'], status=status)


def lookup(key, role):
    if key.startswith('g') and key[1:].isdigit():
        check(role == 'owner' and APP.exists())
        repo = github('/repositories/'+key[1:])
        p = gh_project(repo)
        check(p['id'] == key and p['status'] != 'protected', '此项目受保护。')
        return p, repo
    check(key in cfg['sites'], '未纳入管理。')
    return cloud_project(cfg['sites'][key]), None


def reserve():
    check(shutil.disk_usage(DATA).free > 3*1024**3, '可用空间不足，请先整理备份。')
    return DATA / (time.strftime('%Y%m%d-%H%M%S')+'-'+secrets.token_hex(5))


def snapshot_db(path, target):
    # Opening a live WAL database may require creating -shm. Stage an unchanged
    # pair in the private temporary directory, never write to the live directory.
    wal = Path(str(path)+'-wal')
    journal = Path(str(path)+'-journal')
    def fingerprint():
        result = []
        for item in (path, wal, journal):
            try:
                check(not item.is_symlink())
                stat = item.stat()
                result.append((stat.st_ino, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns))
            except FileNotFoundError:
                result.append(None)
        return result
    staging = target.parent/'staging.db'
    for attempt in range(4):
        before = fingerprint()
        if before[0] and not (before[2] and before[2][1]):
            try:
                shutil.copyfile(path, staging)
                stage_wal = Path(str(staging)+'-wal')
                if before[1]:
                    shutil.copyfile(wal, stage_wal)
                else:
                    stage_wal.unlink(missing_ok=True)
                if fingerprint() == before:
                    break
            except FileNotFoundError:
                pass
        time.sleep(.2)
    else:
        raise Error('数据库繁忙，未取得稳定快照，请稍后重试。')
    src = sqlite3.connect(staging)
    dst = sqlite3.connect(target)
    try:
        deadline = time.monotonic()+30

        def progress(*_):
            check(time.monotonic() < deadline, '数据库繁忙，备份已取消。')
        src.backup(dst, pages=256, progress=progress)
        check(dst.execute('PRAGMA integrity_check').fetchall() == [('ok',)], '数据库未通过校验。')
    finally:
        src.close()
        dst.close()


def cloud_backup(p):
    out = reserve().with_suffix('.zip')
    with tempfile.TemporaryDirectory(dir=DATA) as folder:
        with zipfile.ZipFile(out, 'x', zipfile.ZIP_DEFLATED) as z:
            z.writestr('project.json', json.dumps(p))
            for entry in cfg['sites'][p['id']]['files']:
                root = Path(entry).resolve(strict=True)
                def fail(exc):
                    raise exc
                files = (Path(d)/f for d, _, names in os.walk(root, onerror=fail)
                         for f in names) if root.is_dir() else [root]
                count = 0
                for file in files:
                    check(file.is_file() and not file.is_symlink())
                    if file.name.endswith(('-wal', '-shm', '-journal', '.pyc')):
                        continue
                    dest = Path(Path(entry).name) / file.relative_to(root)
                    if file.suffix == '.db':
                        target = Path(folder)/file.name
                        snapshot_db(file, target)
                        file = target
                    z.write(file, str(dest))
                    count += 1
                check(count or root.name == 'uploads', '发布文件不完整，操作已取消。')
        with zipfile.ZipFile(out) as z:
            check(z.testzip() is None and len(z.namelist()) > 1, '备份未通过校验。')
    return out


def pages_backup(p, repo, pages):
    # Unpublishing Pages retains the entire repository. Save its current source
    # separately via codeload, pinned to an immutable commit, and save the config.
    branch = (pages.get('source') or {}).get('branch') or repo['default_branch']
    if pages.get('build_type') == 'workflow':
        branch = repo['default_branch']
    commit = github('/repos/'+cfg['owner']+'/'+p['name']+'/commits/'+quote(branch, safe=''))['sha']
    check(re.fullmatch('[0-9a-f]{40}', commit))
    out = reserve().with_suffix('.zip')
    url = 'https://codeload.github.com/'+cfg['owner']+'/'+p['name']+'/zip/'+commit
    with tempfile.TemporaryDirectory(dir=DATA) as tmp:
        archive = Path(tmp)/'source.zip'
        deadline = time.monotonic()+150
        with requests.get(url, stream=True, timeout=(10, 20), allow_redirects=False) as resp:
            check(resp.status_code == 200, '未读取到发布源码，操作已取消。')
            with archive.open('wb') as f:
                for chunk in resp.iter_content(65536):
                    check(f.tell() < 512*1024**2 and time.monotonic() < deadline, '备份过大或超时。')
                    f.write(chunk)
        with zipfile.ZipFile(archive) as z:
            check(z.comment == commit.encode() and len(z.namelist()) > 1 and z.testzip() is None,
                  '源码压缩包未通过验证，操作已停止。')
        save(out.with_suffix('.settings'), dict(project=p, pages=pages, commit=commit))
        archive.replace(out)
    return out


def git_backup(p, pages):
    # Public repositories only. No tokens in the command line, config or bundle.
    out = reserve().with_suffix('.bundle')
    with tempfile.TemporaryDirectory(dir=DATA) as tmp:
        def git(*args):
            with subprocess.Popen(['git', '-c', 'http.followRedirects=false',
                                   '-c', 'http.lowSpeedTime=25', '-c', 'http.lowSpeedLimit=256',
                                   '-c', 'http.version=HTTP/1.1', *args],
                                  env={'PATH': '/usr/bin:/bin', 'GIT_TERMINAL_PROMPT': '0'},
                                  start_new_session=True, cwd=tmp, stderr=subprocess.DEVNULL,
                                  stdout=subprocess.PIPE) as proc:
                try:
                    try:
                        stdout, _ = proc.communicate(timeout=20 if args[0] == 'clone' else 25)
                    except subprocess.TimeoutExpired:
                        # A reachable but slow server can still be delivering the pack.
                        pack = Path(tmp)/args[-1]/'objects'/'pack'
                        if args[0] != 'clone' or not pack.is_dir() or not any(pack.iterdir()):
                            raise
                        stdout, _ = proc.communicate(timeout=110)
                except subprocess.TimeoutExpired:
                    os.killpg(proc.pid, signal.SIGKILL)
                    raise Error('备份 Git 超时，已停止操作。请稍后重试。')
                check(proc.returncode == 0, 'Git 备份或核验失败，已停止操作。请稍后重试。')
                return stdout
        started = time.monotonic()
        for attempt in range(3):
            folder = 'clone'+str(attempt)
            try:
                git('clone', '--mirror', p['url']+'.git', folder)
            except Error:
                if attempt == 2 or time.monotonic()-started > 45:
                    raise
            else:
                (Path(tmp)/folder).rename(Path(tmp)/'mirror')
                break
        git('-C', 'mirror', 'fsck', '--full')
        git('-C', 'mirror', 'bundle', 'create', str(out), '--all')
        git('init', '--bare', 'verify')
        git('-C', 'verify', 'bundle', 'verify', str(out))
        git('-C', 'verify', 'fetch', str(out), '+refs/*:refs/*')
        git('-C', 'verify', 'fsck', '--full')
        local = git('-C', 'verify', 'for-each-ref', '--format=%(objectname)%09%(refname)',
                    'refs/heads', 'refs/tags')
        try:
            remote = git('ls-remote', '--refs', p['url']+'.git', 'refs/heads/*', 'refs/tags/*')
        except Error:
            # GitHub's REST API can still be reachable when Git HTTPS is slow.
            check(p.get('name') and re.fullmatch(r'[A-Za-z0-9_.-]+', p['name']))
            refs = []
            for family in ('heads', 'tags'):
                path = '/repos/'+cfg['owner']+'/'+p['name']+'/git/matching-refs/'+family+'/'
                for item in github(path):
                    refs.append(item['object']['sha']+'\t'+item['ref'])
            remote = '\n'.join(refs).encode()
        check(local and sorted(local.splitlines()) == sorted(remote.splitlines()), '远程分支有变动，请重试。')
    save(out.with_suffix('.settings'), dict(project=p, pages=pages))
    return out


def record(p, action, result):
    with LOG.open('a') as log:
        log.write(json.dumps(dict(at=int(time.time()), name=p['name'], id=p['id'],
                                  action=action, result=result))+'\n')


def act(p, repo, action):
    key = p['id']
    if repo is None:
        if action != 'restore':
            archive = cloud_backup(p)
            record(p, 'backup', archive.name)
        if action == 'restore':
            for ext in ('.gone', '.off'):
                (FLAGS / (key+ext)).unlink(missing_ok=True)
        elif action != 'backup':
            mark = FLAGS / (key+('.off' if action == 'pause' else '.gone'))
            mark.touch(exist_ok=False)
            mark.chmod(0o644)
        return '操作完成'
    path = '/repos/'+cfg['owner']+'/'+p['name']
    state = DATA / (str(repo['id'])+'.json')
    live = p['status'] == 'live'
    pages = github(path+'/pages', token_for(repo, {'pages': 'read'})) if live else read(state)['pages']
    if action != 'restore':
        if action != 'backup':
            check(not pages.get('cname'), '自定义域名需先在 GitHub 核对 DNS 并解绑。')
        archive = (pages_backup(p, repo, pages) if action in ('pause', 'remove')
                   else git_backup(p, pages))
        record(p, 'backup', archive.name)
        if action == 'backup':
            return '已核验 Git 备份'
    token = token_for(repo, {'administration': 'write'} if action == 'erase' else ADMIN)
    current = github(path, token)
    check(gh_project(current) == p and current['id'] == repo['id'])
    if action == 'erase':
        github(path, token, 'DELETE')
        return '仓库已删除，Git 备份已保留'
    if action == 'restore':
        body = {'build_type': pages.get('build_type') or 'legacy'}
        if body['build_type'] != 'workflow':
            body['source'] = {k: pages['source'][k] for k in ('branch', 'path')}
        github(path+'/pages', token, 'POST', body)
        state.unlink()
        if body['build_type'] == 'workflow':
            return '已重新开启 Pages。请到仓库 Actions 运行发布工作流，完成后核对网址。'
        return '已重新开启 Pages，发布构建需要一些时间。'
    save(state, dict(name=p['name'], status='paused' if action == 'pause' else 'removed', pages=pages))
    github(path+'/pages', token, 'DELETE')
    return '已关闭 Pages，仓库保留。GitHub 更新可能需要几分钟。'


def needs_verification(action, key):
    # GitHub uses the same Pages DELETE endpoint for pause and remove.
    return action in DELETIONS or (action == 'pause' and key.startswith('g'))


def api(data, sid):
    method = data['method']
    digest = fingerprint(sid)
    trust = device(digest)
    role = trust.get('role')
    if method == 'status':
        return dict(role=role, ready=APP.exists(), owner=cfg['owner'],
                    until=trust.get('until', 0), deleteUntil=trust.get('deleteUntil', 0))
    if method in ('cloud', 'verifyCloud'):
        if method == 'verifyCloud':
            check(role == 'cloud', '请重新登录。')
        check(hmac.compare_digest(cfg['digest'], hashlib.sha256(data['code'].encode()).hexdigest()),
              '管理码不正确。请使用手机管理码，发现项目的配对码只能读取清单。')
        return {'session': session('cloud', digest, method == 'verifyCloud')}
    check(role, '请重新登录。')
    if method in ('logout', 'logoutAll', 'forgetDeletion'):
        revoke(digest, method)
        return {}
    if method == 'list':
        history = [json.loads(line) for line in LOG.read_text().splitlines()] if LOG.exists() else []
        if role != 'owner':
            history = [h for h in history if not h['id'].startswith('g')]
        return dict(cloud=[cloud_project(row) for row in cfg['sites'].values()],
                    history=history[-50:][::-1])
    if method == 'github':
        check(role == 'owner')
        return dict(rows=repositories(), install=install_link())
    if method == 'prepare':
        p, repo = lookup(data['id'], role)
        action = data['action']
        valid = ['backup', 'pause', 'remove'] if p['status'] == 'live' else ['backup', 'restore']
        if repo:
            valid.append('erase')
        check(action in valid)
        if needs_verification(action, p['id']) and trust['deleteUntil'] <= time.time():
            return dict(verify=True, role=role)
        nonce = secrets.token_urlsafe(24)
        phrase = cfg['owner']+'/'+p['name'] if action == 'erase' else (
            p['name'] if action == 'remove' else '')
        prompts[nonce] = (time.time()+120, digest, p, action, phrase)
        return dict(nonce=nonce, project=p, action=action, phrase=phrase)
    check(method == 'confirm')
    pending = prompts.pop(data['nonce'], None)
    check(pending and pending[0] >= time.time() and pending[1] == digest, '确认已过期，请重新选择。')
    _, _, original, action, phrase = pending
    check(phrase == data.get('phrase', ''), '确认文字不一致。')
    p, repo = lookup(original['id'], role)
    check(p == original)
    check(trust['until'] > time.time(), '请重新登录。')
    check(not needs_verification(action, p['id']) or trust['deleteUntil'] > time.time(), '请重新验证删除权限。')
    record(p, action, '开始')
    try:
        result = act(p, repo, action)
    except Exception:
        record(p, action, '未确认完成，请核查')
        raise
    record(p, action, result)
    return dict(message=result)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data, content='application/json', status=200, redirect=None, cookie=None):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', content if content.startswith('image/') else content+'; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        if redirect:
            self.send_header('Location', redirect)
        if cookie:
            name, value = cookie
            attrs = 'Lax; Max-Age=600' if name == 'flow' else f'Strict; Max-Age={TRUST_SECONDS}'
            if not value:
                attrs = 'Strict; Max-Age=0'
            self.send_header('Set-Cookie', f'__Host-mm-{name}={value}; Path=/; Secure; HttpOnly; SameSite={attrs}')
        self.end_headers()
        self.wfile.write(body)

    def cookie(self, name):
        return dict(part.strip().split('=', 1) for part in self.headers.get('Cookie', '').split(';')
                    if '=' in part).get('__Host-mm-'+name, '')

    def handle_request(self):
        for store in (flows, prompts):
            for key in list(store):
                if store[key][0] <= time.time():
                    del store[key]
        req = urlsplit(self.path)
        check(req.path.startswith(PREFIX))
        path = req.path[len(PREFIX):]
        if self.command == 'GET':
            if path == 'icon-192.png':
                return self.reply((ROOT / path).read_bytes(), 'image/png')
            if path in ('', 'manager.js', 'manager.css'):
                return self.reply((ROOT / (path or 'index.html')).read_bytes(),
                                  {'': 'text/html', 'manager.js': 'application/javascript',
                                   'manager.css': 'text/css'}[path])
            if path in ('login', 'created'):
                url, sid = callback(path, parse_qs(req.query), self.cookie('flow'))
                return self.reply({}, status=303, redirect=url, cookie=('session', sid) if sid else None)
            if path == 'installed':
                return self.reply({}, status=303, redirect=BASE+'#installed')
            return self.reply({}, status=404)
        if (path != 'api' or self.headers.get('Origin') != BASE[:-len(PREFIX)]
                or self.headers.get_content_type() != 'application/json'
                or self.headers.get('X-MeowMemo') != 'manage'):
            return self.reply({}, status=403)
        length = int(self.headers.get('Content-Length', '0'))
        check(0 < length <= 4096)
        data = json.loads(self.rfile.read(length))
        if data['method'] == 'start':
            binding, result = start(self.cookie('session'), data.get('deletion') is True)
            return self.reply(result, cookie=('flow', binding))
        result = api(data, self.cookie('session'))
        if data['method'] == 'status' and data.get('loginLink') is True:
            cookie = login_link(result, self.cookie('session'), self.cookie('flow'))
            return self.reply(result, cookie=cookie)
        sid = result.pop('session', None)
        if data['method'] in ('logout', 'logoutAll'):
            sid = ''
        self.reply(result, cookie=('session', sid) if sid is not None else None)

    def do_GET(self):
        try:
            self.handle_request()
        except Exception as e:
            msg = str(e) if isinstance(e, Error) else '操作未确认完成，请刷新核对。备份或权限检查失败时不会继续删除。'
            if self.command == 'GET':
                return self.reply({}, status=303, redirect=BASE+'#error')
            self.reply(dict(error=msg), status=400)

    do_POST = do_GET


if __name__ == '__main__':
    os.umask(0o077)
    cfg = read(CONFIG)
    BASE = 'https://'+cfg['host']+PREFIX
    if int(os.environ.get('LISTEN_FDS', 0)) != 1 or int(os.environ.get('LISTEN_PID', 0)) != os.getpid():
        raise RuntimeError('Requires systemd socket activation')
    with UnixStreamServer('', Handler, bind_and_activate=False) as server:
        server.socket.close()
        server.socket = socket.socket(fileno=3)
        server.serve_forever()
