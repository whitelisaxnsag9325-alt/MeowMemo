import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.location = new URL('https://test.github.io/MeowMemo/');
globalThis.window = globalThis;
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
});
const { cachedPages, discover, installerReleaseUrl, missing } = await import('../src/utils/discovery.ts');
const latest = 'https://github.com/test/bunny/releases/latest';
const asset = 'Bunny-win-Setup.exe';
const item = {repo: 'bunny', asset, tag: 'v1', title: '兔子'};
const repos = [{ name: 'bunny', description: '' }];
const catalog = { owner: 'test', checked: 100, repos, installers: [item] };
const paired = 'MM1.192.0.2.1.' + 'x'.repeat(43);
const key = 'meowmemo_pages_test';

async function refresh(snapshot) {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push([url, !!options.headers?.Authorization]);
    if (url === './github-pages.json') return Response.json(snapshot);
    return Response.json({ owner: 'test', checked: 1000, repos });
  };
  const feed = await discover('github', paired, new AbortController());
  assert.deepEqual(requests, [['https://192.0.2.1/meowmemo/v1/github', true], ['./github-pages.json', false]]);
  return feed;
}

test('upgrades a Pages-only cache, keeping the website, release and platform downloads distinct', async () => {
  store.set(key, JSON.stringify({ owner: 'test', checked: 500, repos }));
  const {items} = await refresh({...catalog, installers: [item, {...item, asset: '兔子.apk'}]});
  const [win, android, page] = items;
  assert.equal(win.url, latest + '/download/' + asset);
  assert.equal(win.secondaryLink.url, latest);
  assert.equal(android.url, latest + '/download/' + encodeURIComponent('兔子.apk'));
  assert.equal(page.url, 'https://test.github.io/bunny/');
  assert.deepEqual(missing(items, [page]), [win, android]);
  assert.deepEqual(missing(items, [win]), [android, page]);
  assert.deepEqual(missing(items, [{url: latest, secondaryLink: {url: win.url}}]), [android, page]);
  assert.deepEqual(cachedPages().items, items);
});

test('retains packages across old, invalid or unavailable snapshots, honors explicit withdrawal', async () => {
  store.clear();
  await refresh(catalog);
  for (const bad of [null, {...catalog, owner: 'other'}, {...catalog, checked: 99, installers: []},
    {...catalog, installers: [{...item, asset: '../bad.exe'}]}, {...catalog, installers: undefined}]) {
    const result = await refresh(bad);
    assert.equal(result.packagesCached, true);
    assert.equal(result.items[0].url, latest + '/download/' + asset);
  }
  const newer = await refresh({...catalog, checked: 101, installers: []});
  assert.equal(newer.items.length, 1);
  assert.equal(cachedPages().items[0].url, 'https://test.github.io/bunny/');
});

test('preview links stay on GitHub and point to the correct release', () => {
  assert.equal(installerReleaseUrl(latest + '/download/' + asset), latest);
  assert.equal(installerReleaseUrl('https://github.com/test/bunny/releases/download/v1/bunny.apk'),
    'https://github.com/test/bunny/releases/tag/v1');
  for (const url of [latest, latest + '/download/release.json', latest + '/download/app.nupkg',
    latest + '/download/%2Fbad.apk', 'https://other.com/test/bunny/releases/latest/download/a.apk']) {
    assert.equal(installerReleaseUrl(url), undefined);
  }
});
