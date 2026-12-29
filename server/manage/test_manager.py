"""Exercise the actual management logic on disposable files and a fake GitHub API."""
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import manager as m


class Tests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.tree = root/'site'
        self.tree.mkdir()
        (self.tree/'index.html').write_text('fixture')
        db = sqlite3.connect(self.tree/'a.db')
        db.execute('create table records(id integer)')
        db.close()
        self.owner = dict(id=123, login='example')
        self.site = dict(name='样本', id='t0', url='https://example.org/', files=[str(self.tree)])
        cfg = dict(digest=m.fingerprint('sample'), host='example.org', uid=123, owner='example', self=9, sites={'t0':self.site})
        attrs = dict(cfg=cfg, DATA=root, FLAGS=root, APP=root/'app.json', LOG=root/'history',
                     BASE='https://example.org/meowmemo/manage/', prompts={}, flows={})
        ctx = patch.multiple(m, create=True, **attrs)
        ctx.start()
        self.addCleanup(ctx.stop)
        self.sid = m.session('owner')

    def trust(self):
        self.sid = m.session('owner', m.fingerprint(self.sid), True)

    def prepare(self, key, action):
        return m.api(dict(method='prepare', id=key, action=action), self.sid)

    def execute(self, key, action):
        op = self.prepare(key, action)
        return m.api(dict(method='confirm', nonce=op['nonce'], phrase=op['phrase']), self.sid)

    def test_cloud(self):
        self.trust()
        for action, status in [('pause','paused'), ('restore','live'), ('remove','removed'), ('restore','live')]:
            self.execute('t0',action)
            self.assertEqual(m.cloud_project(self.site)['status'],status)
        self.assertEqual(len(list(m.DATA.glob('*.zip'))),2)
        with patch.object(m,'cloud_backup',side_effect=m.Error('fail')):
            with self.assertRaises(m.Error):
                self.execute('t0','remove')
        self.assertEqual(m.cloud_project(self.site)['status'],'live')

    def test_limits(self):
        self.trust()
        for key in ['../site', 'foo']:
            with self.assertRaises(m.Error):
                self.prepare(key,'remove')
        op = self.prepare('t0','remove')
        req = dict(method='confirm', nonce=op['nonce'], phrase='wrong')
        with self.assertRaises(m.Error):
            m.api(req,self.sid)
        req['phrase'] = op['phrase']
        with self.assertRaises(m.Error):
            m.api(req,self.sid)
        with self.assertRaises(m.Error):
            m.api(dict(method='github'),m.session('cloud'))
        binding, result = m.start()
        self.assertTrue(result['manifest']['url'].startswith('https://'))
        self.assertTrue(result['manifest']['hook_attributes']['url'].startswith('https://'))
        self.assertFalse(result['manifest']['hook_attributes']['active'])
        state = result['url'].split('=')[1]
        with self.assertRaises(m.Error):
            m.callback('created',dict(state=[state], code=['badcallback']),binding+'x')
        with patch.object(m,'github',return_value=dict(owner=dict(id=321,login='other'))):
            with self.assertRaises(m.Error):
                m.callback('created',dict(state=[state], code=['badcallback']),binding)
        self.assertFalse(m.APP.exists())

    def test_login_link(self):
        status = m.api(dict(method='status'), '')
        self.assertIsNone(m.login_link(status, '', ''))
        m.save(m.APP, dict(id=1, client_id='fake'))
        session = m.session('owner')
        self.assertIsNone(m.login_link(m.api(dict(method='status'), session), session, ''))
        status = m.api(dict(method='status'), '')
        name, binding = m.login_link(status, '', '')
        self.assertEqual(name, 'flow')
        link = m.urlsplit(status['loginUrl'])
        self.assertEqual((link.scheme, link.netloc, link.path), ('https','github.com','/login/oauth/authorize'))
        state = m.parse_qs(link.query)['state'][0]
        self.assertEqual(m.flows[state][1], binding)
        self.assertFalse(m.flows[state][-1])
        other = m.api(dict(method='status'), '')
        self.assertIsNone(m.login_link(other, '', binding))
        self.assertNotIn('loginUrl', other)
        with self.assertRaises(m.Error):
            m.callback('login', dict(state=[state], code=['fakecode']), 'wrong')
        self.assertIn(state, m.flows)

    def test_github(self):
        m.save(m.APP, {'id':123})
        self.sid = m.session('owner')
        repo = dict(name='fixture',owner=self.owner,id=2,private=False,archived=False,fork=False,has_pages=True)
        source = dict(branch='main',path='/docs')
        calls = []

        def fake(path, token='', method='GET', body=None):
            if path == '/repositories/9':
                return dict(repo,id=9)
            if path.endswith('/pages'):
                if method != 'GET':
                    calls.append(method)
                    repo['has_pages'] = method == 'POST'
                    if method == 'POST':
                        self.assertEqual(body['source'], source)
                return dict(build_type='legacy',source=source)
            if method == 'DELETE':
                calls.append('erase')
            return repo

        with patch.object(m,'pages_backup',return_value=Path('test.zip')), patch.object(m,'github',fake), patch.object(m,'token_for',return_value='test'), \
                patch.object(m,'git_backup',return_value=Path('test.bundle')) as backup:
            for action in ('pause', 'remove', 'erase'):
                self.assertTrue(self.prepare('g2',action)['verify'])
            self.trust()
            with self.assertRaises(m.Error):
                self.prepare('g9','erase')
            for action in ('pause','restore','remove','restore'):
                self.execute('g2',action)
            backup.side_effect=m.Error('fail')
            with self.assertRaises(m.Error):
                self.execute('g2','erase')
            self.assertEqual(calls,['DELETE','POST','DELETE','POST'])
            backup.side_effect=None
            op=self.prepare('g2','erase')
            self.assertEqual(op['phrase'],'example/fixture')
            self.execute('g2','erase')
            self.assertEqual(calls[-1],'erase')

    def test_expiry_and_rotation(self):
        now = 1800000000
        with patch.object(m.time, 'time', return_value=now) as clock:
            self.sid = m.session('owner')
            first = self.sid
            status = lambda: m.api(dict(method='status'), self.sid)
            self.assertEqual(status()['until'], now+2592000)
            self.assertEqual(status()['deleteUntil'], 0)
            self.assertTrue(self.prepare('t0','remove')['verify'])
            self.assertIn('nonce', self.prepare('t0','backup'))
            clock.return_value = now+86400
            self.assertEqual(status()['until'], now+2592000)
            self.trust()
            self.assertEqual(status()['deleteUntil'], now+86400+2592000)
            self.assertNotIn(self.sid, (m.DATA/'devices.json').read_text())
            self.assertIsNone(m.api(dict(method='status'),first)['role'])
            m.flows.clear()
            m.prompts.clear()
            clock.return_value = now+86400+2591999
            op = self.prepare('t0','remove')
            self.assertIn('nonce', op)
            clock.return_value += 1
            self.assertIsNone(status()['role'])
            with self.assertRaises(m.Error):
                m.api(dict(method='confirm',nonce=op['nonce'],phrase=op['phrase']),self.sid)
            self.assertEqual(m.cloud_project(self.site)['status'],'live')

    def test_cloud_trust(self):
        self.sid = m.api(dict(method='cloud', code='sample'), '')['session']
        self.assertTrue(self.prepare('t0','remove')['verify'])
        with self.assertRaises(m.Error):
            m.start(self.sid,True)
        with self.assertRaises(m.Error):
            m.api(dict(method='verifyCloud',code='incorrect'),self.sid)
        self.sid = m.api(dict(method='verifyCloud',code='sample'),self.sid)['session']
        with self.assertRaises(m.Error):
            m.api(dict(method='github'),self.sid)
        with self.assertRaises(m.Error):
            m.api(dict(method='logoutAll'),self.sid)
        op = self.prepare('t0','remove')
        m.api(dict(method='forgetDeletion'),self.sid)
        with self.assertRaises(m.Error):
            m.api(dict(method='confirm',nonce=op['nonce'],phrase=op['phrase']),self.sid)
        self.assertTrue(self.prepare('t0','remove')['verify'])
        m.api(dict(method='logout'),self.sid)
        self.assertIsNone(m.api(dict(method='status'),self.sid)['role'])

    def test_step_up(self):
        m.save(m.APP, dict(id=123,client_id='test',client_secret='sample'))
        self.sid = m.session('owner')
        second = m.session('owner')
        with self.assertRaises(m.Error):
            m.start('',True)
        with self.assertRaises(m.Error):
            m.api(dict(method='verifyCloud',code='sample'),self.sid)

        def begin():
            binding, link = m.start(self.sid,True)
            query = m.parse_qs(m.urlsplit(link['url']).query)
            self.assertEqual(query['prompt'], ['select_account'])
            return 'login', dict(state=query['state'],code=['fakecode']), binding

        args = begin()
        with patch.object(m,'github',side_effect=[{'access_token':'test'},dict(id=0,login='other')]):
            with self.assertRaises(m.Error):
                m.callback(*args)
        self.assertTrue(self.prepare('t0','remove')['verify'])
        args = begin()
        with patch.object(m,'github',side_effect=[{'access_token':'test'},self.owner]):
            url, self.sid = m.callback(*args)
        self.assertEqual(url, m.BASE+'#verified')
        with self.assertRaises(m.Error):
            m.callback(*args)
        self.assertIn('nonce', self.prepare('t0','remove'))
        self.assertEqual(m.api(dict(method='status'),second)['deleteUntil'],0)
        args = begin()
        m.api(dict(method='logoutAll'),second)
        self.assertIsNone(m.api(dict(method='status'),self.sid)['role'])
        with self.assertRaises(m.Error):
            m.callback(*args)

    def test_bundle(self):
        repo = m.DATA/'demo.git'
        for args in [('init','-b','main',str(repo)), ('commit','--allow-empty','-m','test'), ('tag','v1')]:
            subprocess.run(['git','-c','user.email=test@example.org','-c','user.name=test',*args],
                           check=True,cwd=repo if repo.exists() else m.DATA,capture_output=True)
        archive = m.git_backup(dict(url=str(m.DATA/'demo')), {})
        self.assertGreater(archive.stat().st_size,0)


if __name__ == '__main__':
    unittest.main()
