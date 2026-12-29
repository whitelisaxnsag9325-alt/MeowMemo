import { appendFile, writeFile } from 'node:fs/promises';

const owner = (process.env.GITHUB_REPOSITORY_OWNER || 'whitelisaxnsag9325-alt').toLowerCase();
const repository = process.env.GITHUB_REPOSITORY?.split('/')[1] || 'MeowMemo';
const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;

// Publish only public Pages metadata. Never send the workflow token to the site.
const repos = [];
for (let page = 1; ; page++) {
  const url = 'https://api.github.com/users/' + owner + '/repos?type=owner&per_page=100&page=' + page;
  const res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('GitHub inventory HTTP ' + res.status);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('Invalid GitHub inventory');
  for (const row of rows) {
    if (row.private === false && row.has_pages && row.owner?.login?.toLowerCase() === owner) {
      repos.push({ name: row.name, description: (row.description || '').slice(0, 240) });
    }
  }
  if (rows.length < 100) break;
}
repos.sort((a, b) => a.name.localeCompare(b.name, 'en'));
if (!repos.some(r => r.name.toLowerCase() === repository.toLowerCase())) {
  throw new Error('Pages inventory does not include the current site');
}
const catalog = { owner, checked: Date.now(), repos };
await writeFile('github-pages.json', JSON.stringify(catalog));
let publish = true;
if (process.env.GITHUB_EVENT_NAME === 'schedule') {
  const url = 'https://' + owner + '.github.io/' + repository + '/github-pages.json?t=' + Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (res.ok) {
    const previous = await res.json();
    publish = previous.owner !== owner || JSON.stringify(previous.repos) !== JSON.stringify(repos);
  } else if (res.status !== 404) throw new Error('Cannot compare deployed inventory');
}
console.log(repos.length, 'public Pages sites. Publish:', publish);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'publish=' + publish + '\n');
