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
        cfg = dict(host='example.org', uid=123, owner='example', self=9, sites={'t0':self.site})
        attrs = dict(cfg=cfg, DATA=root, FLAGS=root, APP=root/'app.json', LOG=root/'history',
                     BASE='https://example.org/meowmemo/manage/', prompts={}, sessions={}, flows={})
        ctx = patch.multiple(m, create=True, **attrs)
        ctx.start()
        self.addCleanup(ctx.stop)
        self.sid = m.session('owner')

    def prepare(self, key, action):
        return m.api(dict(method='prepare', id=key, action=action), self.sid)

    def execute(self, key, action):
        op = self.prepare(key, action)
        return m.api(dict(method='confirm', nonce=op['nonce'], phrase=op['phrase']), self.sid)

    def test_cloud(self):
        for action, status in [('pause','paused'), ('restore','live'), ('remove','removed'), ('restore','live')]:
            self.execute('t0',action)
            self.assertEqual(m.cloud_project(self.site)['status'],status)
        self.assertEqual(len(list(m.DATA.glob('*.zip'))),2)
        with patch.object(m,'cloud_backup',side_effect=m.Error('fail')):
            with self.assertRaises(m.Error):
                self.execute('t0','remove')
        self.assertEqual(m.cloud_project(self.site)['status'],'live')

    def test_limits(self):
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

    def test_github(self):
        m.save(m.APP, {'id':123})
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

    def test_bundle(self):
        repo = m.DATA/'demo.git'
        for args in [('init','-b','main',str(repo)), ('commit','--allow-empty','-m','test'), ('tag','v1')]:
            subprocess.run(['git','-c','user.email=test@example.org','-c','user.name=test',*args],
                           check=True,cwd=repo if repo.exists() else m.DATA,capture_output=True)
        archive = m.git_backup(dict(url=str(m.DATA/'demo')), {})
        self.assertGreater(archive.stat().st_size,0)


if __name__ == '__main__':
    unittest.main()
