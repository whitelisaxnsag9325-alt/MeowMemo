import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalog, inventoryChanged, releaseInstallers } from './pages-catalog.mjs';

const uploaded = name => ({ name, state: 'uploaded', size: 512 });
const rabbit = {
  tag_name: 'v1.0.0.9', name: '疯狂的兔子 v1.0.0.9 ',
  assets: ['BwaaDesktop-1.0.9-full.nupkg', 'BwaaDesktop-win-Setup.exe', 'releases.win.json'].map(uploaded),
};
const expected = { repo: 'sunyuheng', asset: 'BwaaDesktop-win-Setup.exe', title: '疯狂的兔子', tag: 'v1.0.0.9' };

test('keeps the rabbit installer, excluding the update package and manifest', () => {
  assert.deepEqual(releaseInstallers('sunyuheng', rabbit), [expected]);
  for (const flag of ['draft', 'prerelease']) {
    assert.deepEqual(releaseInstallers('sunyuheng', { ...rabbit, [flag]: true }), []);
  }
});

test('lists distinct platform packages, putting named installers first', () => {
  const files = ['a.msi', 'b.msix', 'c.APK', 'd.dmg', 'e.pkg', 'f.deb', 'g.rpm', 'h.AppImage'];
  const assets = [...files, 'z-Installer.EXE', 'demo.exe', 'portable-setup.exe', 'uninstaller.exe',
    'update-helper.msi', 'delta.apk', 'patch.pkg', 'demo.zip', 'setup.exe.sha256', '../setup.exe'].map(uploaded);
  assets.push({ ...uploaded('partial.apk'), state: 'new' }, { ...uploaded('empty.msi'), size: 0 });
  const items = releaseInstallers('demo', { name: 'v2', tag_name: 'v2', assets });
  assert.deepEqual(items.map(i => i.asset), ['z-Installer.EXE', ...files]);
  assert.ok(items.every(i => i.title === 'demo'));
});

const row = name => ({ name, owner: { login: 'Test' }, private: false, has_pages: true });
const rows = [row('MeowMemo'), { ...row('private'), private: true }, { ...row('fork'), owner: { login: 'other' } }];

test('discovers public installers with or without Pages and accepts missing releases', async () => {
  for (const has_pages of [true, false]) {
    const catalog = await buildCatalog('test', 'MeowMemo', async url => {
      const path = new URL(url).pathname;
      if (path === '/users/test/repos') return Response.json([...rows, { ...row('sunyuheng'), has_pages }]);
      if (path === '/repos/test/MeowMemo/releases/latest') return new Response(null, { status: 404 });
      assert.equal(path, '/repos/test/sunyuheng/releases/latest');
      return Response.json(rabbit);
    });
    assert.deepEqual(catalog.repos.map(r => r.name), has_pages ? ['MeowMemo', 'sunyuheng'] : ['MeowMemo']);
    assert.deepEqual(catalog.installers, [expected]);
  }
});

test('aborts on GitHub failures or malformed releases instead of publishing an incomplete list', async () => {
  for (const failure of [new Response(null, { status: 403 }), new Response(null, { status: 502 }), Response.json({})]) {
    await assert.rejects(buildCatalog('test', 'MeowMemo', async url =>
      url.endsWith('/latest') ? failure : Response.json(rows)), /GitHub inventory HTTP|Invalid release/);
  }
});

test('scheduled runs ignore timestamps but detect installer changes and old catalogs', () => {
  const current = { owner: 'test', checked: 1, repos: [], installers: [expected] };
  assert.equal(inventoryChanged({ ...current, checked: 2 }, current), false);
  assert.equal(inventoryChanged({ ...current, installers: undefined }, current), true);
  assert.equal(inventoryChanged({ ...current, installers: [{ ...expected, tag: 'v1.0.0.8' }] }, current), true);
});
