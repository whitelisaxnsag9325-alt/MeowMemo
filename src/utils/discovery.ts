import type { ProjectItem } from '../types/project';

export type Source = 'github' | 'tencent';
export type Candidate = Pick<ProjectItem, 'name' | 'url' | 'tags' | 'description' | 'secondaryLink'> & {
  platformId: Source;
};
export const githubOwner = location.hostname.match(/^([a-z\d-]+)\.github\.io$/i)?.[1]
  ?? 'whitelisaxnsag9325-alt';

export function siteKey(raw: string) {
  try {
    const url = new URL(raw);
    let path = url.pathname.replace(/\/index\.html?$/i, '').replace(/\/+$/, '');
    if (url.hostname === 'github.com' || url.hostname.endsWith('.github.io')) {
      path = path.replace(/\.git$/i, '').toLowerCase();
    }
    return url.host + path;
  } catch {
    return raw.trim();
  }
}

export function missing(items: Candidate[], projects: ProjectItem[]) {
  const seen = new Set<string>();
  for (const p of projects) {
    seen.add(siteKey(p.url));
    if (p.secondaryLink) seen.add(siteKey(p.secondaryLink.url));
  }
  return items.filter((item) => {
    const key = siteKey(item.url);
    if (seen.has(key) || (item.secondaryLink && seen.has(siteKey(item.secondaryLink.url)))) return false;
    seen.add(key);
    return true;
  });
}

class DiscoveryError extends Error {}
async function request(url: string, signal: AbortSignal, token?: string) {
  const response = await fetch(url, {
    signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    redirect: 'error', headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
  if (response.status === 401 && token) throw new DiscoveryError('配对码无效，请重新连接。');
  if (!token && [403, 429].includes(response.status)) {
    throw new DiscoveryError('GitHub 暂时限制了请求，请稍后重试。');
  }
  if (!response.ok) throw new DiscoveryError('暂时无法读取项目，请稍后重试。');
  return response.json();
}

// Prefer the user's existing labels to terse repository descriptions on first collection.
const known: Record<string, [string, string]> = {
  meowmemo: ['MeowMemo · 个人项目库', '发现和整理项目网址，支持标签、星标与离线备份。'],
  myweb: ['米米记账 · MimiNote', '记录日常收支，按周分配预算，支持离线记账。'],
  gaoshu: ['高数上 · 随手练', '导入题库，手写演算、标记疑问和查看练习进度。'],
  dongzhi: ['冬至大如年 · 雪夜雾窗', '在雪夜里擦开玻璃上的雾气，读一封冬至祝福。'],
  'fengbao-christmas': ['逢宝的圣诞记忆树', '点开星河中的照片，浏览圣诞相册。'],
};

async function pages(signal: AbortSignal): Promise<Candidate[]> {
  const found: Candidate[] = [];
  for (let page = 1; ; page++) {
    const repos = await request('https://api.github.com/users/' + githubOwner +
      '/repos?type=owner&per_page=100&page=' + page, signal);
    if (!Array.isArray(repos)) throw new Error();
    for (const repo of repos) {
      if (!repo.has_pages || repo.private || typeof repo.name !== 'string' ||
          !/^[\w.-]+$/.test(repo.name) || repo.owner?.login?.toLowerCase() !== githubOwner) continue;
      const name = repo.name;
      const domain = githubOwner + '.github.io';
      const path = name.toLowerCase() === domain ? '' : name + '/';
      const label = Object.hasOwn(known, name.toLowerCase()) ? known[name.toLowerCase()] : undefined;
      found.push({
        name: label?.[0] ?? name, platformId: 'github', url: 'https://' + domain + '/' + path,
        description: label?.[1] ?? (repo.description || 'GitHub Pages · ' + name).slice(0, 240),
        tags: ['GitHub Pages'], secondaryLink: {label: 'GitHub 仓库', url: 'https://github.com/' + githubOwner + '/' + name},
      });
    }
    if (repos.length < 100) return found;
  }
}

async function cloud(code: string, signal: AbortSignal): Promise<Candidate[]> {
  const match = /^MM1\.((?:\d{1,3}\.){3}\d{1,3})\.([A-Za-z0-9_-]{43})$/.exec(code);
  if (!match || match[1].split('.').some((v) => Number(v) > 255 || String(+v) !== v)) {
    throw new DiscoveryError('请选择配对码文件，或粘贴完整的 MM1 配对码。');
  }
  const host = match[1];
  const data = await request('https://' + host + '/meowmemo/v1/projects', signal, match[2]);
  if (!Array.isArray(data.projects) || !Number.isFinite(data.generatedAt)) throw new Error();
  if (Date.now() - data.generatedAt > 30 * 60_000) {
    throw new DiscoveryError('服务器清单超过 30 分钟未刷新，请稍后重试。');
  }
  return data.projects.map((row: Record<string, unknown>) => {
    if (typeof row.url !== 'string' || typeof row.name !== 'string') throw new Error();
    const url = new URL(row.url);
    if (!['http:', 'https:'].includes(url.protocol) || url.host !== host ||
        url.username || url.password || url.search || url.hash) throw new Error();
    return {
      name: row.name.slice(0, 80), url: url.href, platformId: 'tencent',
      description: typeof row.description === 'string' ? row.description.slice(0, 240) : '',
      tags: Array.isArray(row.tags) ? row.tags.filter((t) => typeof t === 'string').slice(0, 8) : [],
    };
  });
}

export async function discover(source: Source, code: string, controller: AbortController) {
  const timer = window.setTimeout(() => controller.abort(), 15_000);
  try {
    return source === 'github' ? await pages(controller.signal) : await cloud(code, controller.signal);
  } catch (error) {
    if (error instanceof DiscoveryError) throw error;
    throw new Error(navigator.onLine ? '检查失败，请确认网络后重试。' : '当前离线，联网后将重试。');
  } finally {
    window.clearTimeout(timer);
  }
}
