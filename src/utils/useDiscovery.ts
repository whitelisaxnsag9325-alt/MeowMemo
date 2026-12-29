import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectItem } from '../types/project';
import { CLOUD_INTERVAL, GITHUB_INTERVAL, cachedPages, Candidate, discover, missing, siteKey, Source } from './discovery';

const PAIR = 'meowmemo_catalog_pair_v1';
const IGNORED = 'meowmemo_discovery_ignored_v1';
const sources: Source[] = ['github', 'tencent'];
type Feed = { slow: boolean; origin: string; items: Candidate[]; checking: boolean; checked: number; error: string; packagesCached?: boolean };
const empty: Feed = { slow: false, origin: '', items: [], checking: false, checked: 0, error: '' };
function read(key: string) {
  try { return localStorage.getItem(key) || ''; } catch { return ''; }
}
function readIgnored(): string[] {
  try {
    const keys = JSON.parse(read(IGNORED));
    return Array.isArray(keys) ? keys.filter((k) => typeof k === 'string') : [];
  } catch { return []; }
}

export function useDiscovery(projects: ProjectItem[]) {
  const [feeds, setFeeds] = useState<Record<Source, Feed>>(() => ({
    github: { ...empty, ...cachedPages() }, tencent: empty,
  }));
  const [paired, setPaired] = useState(() => Boolean(read(PAIR)));
  const [ignored, setIgnored] = useState(readIgnored);
  const active = useRef<Partial<Record<Source, AbortController>>>({});
  const due = useRef({github: 0, tencent: 0});

  const refresh = useCallback(async (source: Source, force = true, pairing?: string) => {
    const code = (pairing ?? read(PAIR)).trim();
    if (source === 'tencent' && !code && pairing === undefined) return;
    if (active.current[source] || (!force && Date.now() < due.current[source])) return;
    const controller = new AbortController();
    active.current[source] = controller;
    due.current[source] = Date.now() + (source === 'github' ? GITHUB_INTERVAL : CLOUD_INTERVAL);
    const update = (patch: Partial<Feed>) => setFeeds((f) => ({
      ...f, [source]: { ...f[source], ...patch },
    }));
    update({checking: true, error: ''});
    try {
      const feed = await discover(source, code, controller);
      if (active.current[source] !== controller) return;
      if (pairing !== undefined) {
        try { localStorage.setItem(PAIR, code); }
        catch { throw new Error('无法保存配对，请允许本机存储。'); }
        setPaired(true);
      }
      due.current[source] = Date.now() + feed.retryMs;
      update({ ...feed, checking: false, error: '' });
    } catch (error) {
      if (active.current[source] === controller) {
        update({checking: false, error: (error as Error).message});
      }
    } finally {
      if (active.current[source] === controller) delete active.current[source];
    }
  }, []);

  useEffect(() => {
    const check = () => {
      if (!document.hidden && navigator.onLine) sources.forEach((s) => void refresh(s, false));
    };
    const online = () => { due.current = {github: 0, tencent: 0}; check(); };
    const sync = (e: StorageEvent) => {
      if (e.key === IGNORED) setIgnored(readIgnored());
      if (e.key === PAIR || e.key === null) {
        active.current.tencent?.abort();
        delete active.current.tencent;
        setFeeds((f) => ({ ...f, tencent: empty }));
        setPaired(Boolean(read(PAIR)));
        void refresh('tencent');
      }
    };
    const initial = window.setTimeout(check, 0);
    const interval = window.setInterval(check, 3000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', online);
    window.addEventListener('storage', sync);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', online);
      window.removeEventListener('storage', sync);
      sources.forEach((s) => active.current[s]?.abort());
    };
  }, [refresh]);

  const previousPair = useRef(paired);
  useEffect(() => {
    if (previousPair.current === paired) return;
    previousPair.current = paired;
    active.current.github?.abort();
    delete active.current.github;
    due.current.github = 0;
    if (!document.hidden && navigator.onLine) void refresh('github');
  }, [paired, refresh]);

  function disconnect() {
    localStorage.removeItem(PAIR);
    active.current.tencent?.abort();
    delete active.current.tencent;
    setFeeds((f) => ({ ...f, tencent: empty }));
    setPaired(false);
  }

  function ignore(items: Candidate[], hide: boolean) {
    const keys = new Set(ignored);
    for (const item of items) {
      if (hide) keys.add(siteKey(item.url));
      else keys.delete(siteKey(item.url));
    }
    const next = [...keys];
    setIgnored(next);
    try { localStorage.setItem(IGNORED, JSON.stringify(next)); } catch { /* session only */ }
  }

  const bySource = useMemo(() => {
    const keys = new Set(ignored);
    const group = (source: Source) => {
      const feed = feeds[source];
      const candidates = missing(feed.items, projects);
      return { ...feed, pending: candidates.filter((i) => !keys.has(siteKey(i.url))),
        hidden: candidates.filter((i) => keys.has(siteKey(i.url))) };
    };
    return { github: group('github'), tencent: group('tencent') };
  }, [feeds, ignored, projects]);
  return { bySource, paired, refresh, disconnect, ignore,
    count: bySource.github.pending.length + bySource.tencent.pending.length };
}

export type Discovery = ReturnType<typeof useDiscovery>;
