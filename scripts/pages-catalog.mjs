import { appendFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const installer = /setup|installer|install\b|安装(?:包|版|程序)/i;
const excluded = /portable|unins(?:tall|\d)|update|helper|delta|patch|debug|便携|绿色版|免安装|卸载|更新|补丁/i;

function isInstaller({ name, state, size }) {
  if (state !== 'uploaded' || !(size > 0) || typeof name !== 'string' || /[/\\\x00-\x1f]/.test(name)) return false;
  if (excluded.test(name)) return false;
  // An arbitrary Windows executable might just launch the app.
  return /\.(msi|msix|apk|dmg|pkg|deb|rpm|appimage)$/i.test(name) ||
    (/\.exe$/i.test(name) && installer.test(name));
}

export function releaseInstallers(repo, release) {
  if (release.draft || release.prerelease) return [];
  const tag = release.tag_name?.trim();
  if (!tag || !Array.isArray(release.assets)) throw new Error('Invalid release for ' + repo);
  let title = release.name?.trim() || '';
  if (title.toLowerCase().endsWith(tag.toLowerCase())) {
    title = title.slice(0, -tag.length).replace(/[\s:：–—-]+$/, '');
  }
  return release.assets.filter(isInstaller)
    .sort((a, b) => Number(installer.test(b.name)) - Number(installer.test(a.name)) ||
      a.name.localeCompare(b.name, 'en'))
    .map(({ name }) => ({ repo, asset: name, title: title || repo, tag }));
}

export async function buildCatalog(owner, repository, request = fetch) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  async function github(path, allowMissing = false) {
    const res = await request('https://api.github.com' + path, {
      headers, redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (allowMissing && res.status === 404) return undefined;
    if (!res.ok) throw new Error('GitHub inventory HTTP ' + res.status + ' for ' + path);
    return res.json();
  }

  const projects = [];
  for (let page = 1; ; page++) {
    const rows = await github('/users/' + owner + '/repos?type=owner&per_page=100&page=' + page);
    if (!Array.isArray(rows)) throw new Error('Invalid GitHub inventory');
    for (const row of rows) {
      if (row.private !== false || row.owner?.login?.toLowerCase() !== owner) continue;
      if (!row.name || !/^[\w.-]+$/.test(row.name)) throw new Error('Invalid GitHub repository');
      projects.push(row);
    }
    if (rows.length < 100) break;
  }
  projects.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const repos = projects.filter(row => row.has_pages)
    .map(row => ({ name: row.name, description: (row.description || '').slice(0, 240) }));
  if (!repos.some(r => r.name.toLowerCase() === repository.toLowerCase())) {
    throw new Error('Pages inventory does not include the current site');
  }
  // Query public releases once per workflow run, including projects without Pages.
  const installers = [];
  for (const { name } of projects) {
    const release = await github('/repos/' + owner + '/' + name + '/releases/latest', true);
    if (release !== undefined) installers.push(...releaseInstallers(name, release));
  }
  return { owner, checked: Date.now(), repos, installers };
}

export function inventoryChanged(previous, current) {
  return previous.owner !== current.owner ||
    JSON.stringify(previous.repos) !== JSON.stringify(current.repos) ||
    JSON.stringify(previous.installers) !== JSON.stringify(current.installers);
}

async function main() {
  const owner = (process.env.GITHUB_REPOSITORY_OWNER || 'whitelisaxnsag9325-alt').toLowerCase();
  const repository = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'MeowMemo';
  const catalog = await buildCatalog(owner, repository);
  await writeFile('github-pages.json', JSON.stringify(catalog));
  let publish = true;
  if (process.env.GITHUB_EVENT_NAME === 'schedule') {
    // Never send the workflow token to the public site.
    const url = 'https://' + owner + '.github.io/' + repository + '/github-pages.json?t=' + Date.now();
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (res.ok) publish = inventoryChanged(await res.json(), catalog);
    else if (res.status !== 404) throw new Error('Cannot compare deployed inventory');
  }
  console.log(catalog.repos.length, 'public Pages sites,', catalog.installers.length, 'installers. Publish:', publish);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'publish=' + publish + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
