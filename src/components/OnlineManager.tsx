import { createContext, useContext, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { ProjectItem } from '../types/project';
import { githubOwner, isInstallerUrl, pairInfo } from '../utils/discovery';

// Pin the destination. A URL imported from an arbitrary backup must never choose the login server.
const trusted = 'd883577a57a9c02aa6278e5a8817477644c6cbb58628a73956c5ac9883d62c46';
const Management = createContext({host: '', appearance: 'system', scale: 'standard', remember: async (_: string) => false});

async function valid(host: string) {
  if (!/^([0-9]{1,3}\.){3}[0-9]{1,3}$/.test(host) || !crypto.subtle) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(host));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('') === trusted;
}

export function OnlineProvider({projects, paired, appearance, scale, children}: {
  projects: ProjectItem[]; paired: boolean; appearance: string; scale: string; children: React.ReactNode;
}) {
  const [host, setHost] = useState('');
  useEffect(() => {
    let active = true;
    const hosts = new Set<string>();
    try {
      if (paired) hosts.add(pairInfo(localStorage.getItem('meowmemo_catalog_pair_v1') || '').host);
      hosts.add(localStorage.getItem('meowmemo_manager_host') || '');
    } catch { /* No saved address. */ }
    for (const p of projects) {
      if (p.platformId === 'tencent') {
        try { hosts.add(new URL(p.url).hostname); } catch { /* Skip invalid addresses. */ }
      }
    }
    void (async () => {
      for (const candidate of hosts) {
        if (await valid(candidate)) {
          if (active) setHost(candidate);
          return;
        }
      }
      if (active) setHost('');
    })();
    return () => { active = false; };
  }, [projects, paired]);

  async function remember(input: string) {
    try {
      const value = input.trim();
      const ip = new URL(value.includes('://') ? value : 'https://' + value).hostname;
      if (!await valid(ip)) return false;
      setHost(ip);
      try { localStorage.setItem('meowmemo_manager_host', ip); } catch { /* Session only. */ }
      return true;
    } catch { return false; }
  }
  return <Management.Provider value={{host, remember, appearance, scale}}>{children}</Management.Provider>;
}

export function OnlineManager({platform, project}: {platform: string; project?: ProjectItem}) {
  const {host, remember, appearance, scale} = useContext(Management);
  const [error, setError] = useState(false);
  if (platform !== 'github' && platform !== 'tencent') return null;
  if (project && isInstallerUrl(project.url)) return null;
  if (!host) return project ? null : (
    <details className="discovery">
      <summary>线上项目管理</summary>
      <p>首次使用请粘贴专属管理页网址，或在腾讯云卡片完成只读配对。登录后可信任此浏览器 30 天。</p>
      <form className="pair-form" onSubmit={async e => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem('address') as HTMLInputElement;
        setError(!await remember(input.value));
      }}>
        <input className="form-input" name="address" placeholder="管理页网址或 IP" aria-label="管理页网址或 IP" required />
        <button type="submit" className="btn-prominent">连接</button>
      </form>
      {error && <p role="alert">地址不匹配，请核对专属管理页网址。</p>}
    </details>
  );
  let key = '';
  if (project) {
    try {
      const url = new URL(project.url);
      if (platform === 'tencent' && url.hostname === host) key = url.pathname.replace(/\/?$/, '/');
      if (platform === 'github') {
        if (url.hostname === githubOwner+'.github.io') key = url.pathname.split('/')[1];
        if (url.hostname === 'github.com' && url.pathname.split('/')[1] === githubOwner) key = url.pathname.split('/')[2];
      }
    } catch { return null; }
    if (!key) return null;
  }
  return (
    <a className={'online-manager' + (project ? ' compact' : '')}
      href={'https://' + host + '/meowmemo/manage/#' + platform + ':' + encodeURIComponent(key.toLowerCase()) + ':' + appearance + ':' + scale}
      aria-label={project ? '线上管理' : '管理线上项目'} rel="noopener noreferrer" target="_blank">
      <ShieldCheck size={17} /><span>管理{!project && <span className="management-suffix">线上项目</span>}</span>
    </a>
  );
}
