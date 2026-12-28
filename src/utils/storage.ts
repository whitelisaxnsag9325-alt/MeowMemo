import {
  APP_VERSION,
  AppSettings,
  PlatformMeta,
  ProjectItem,
  VaultBackupPayload,
} from '../types/project';
import { DEFAULT_SETTINGS } from '../data/platforms';

const STORAGE_KEYS = {
  projects: 'meowvault_projects_v1',
  customPlatforms: 'meowvault_platforms_v1',
  settings: 'meowvault_settings_v1',
  legacySettings: 'meowmemo_settings_v1',
};

export function generateId(prefix = 'prj'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function isValidHttpUrl(raw: string): boolean {
  const normalized = normalizeUrl(raw);
  if (!normalized) return false;
  try {
    const parsed = new URL(normalized);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname) &&
      (parsed.hostname.includes('.') || parsed.hostname === 'localhost')
    );
  } catch {
    return false;
  }
}

export function formatDisplayUrl(rawUrl: string): { host: string; path: string; full: string } {
  try {
    const parsed = new URL(normalizeUrl(rawUrl));
    const host = parsed.host.replace(/^www\./, '');
    const rawPath = `${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
    const decodedPath = rawPath ? decodeURIComponent(rawPath) : '';
    const full = decodedPath ? `${host}${decodedPath}` : host;
    return { host, path: decodedPath, full };
  } catch {
    const cleaned = rawUrl.replace(/^https?:\/\//i, '');
    return { host: cleaned, path: '', full: cleaned };
  }
}

export function loadVaultData(): {
  projects: ProjectItem[];
  customPlatforms: PlatformMeta[];
  settings: AppSettings;
} {
  try {
    const rawProjects = localStorage.getItem(STORAGE_KEYS.projects);
    const rawPlatforms = localStorage.getItem(STORAGE_KEYS.customPlatforms);
    const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);

    let settings: AppSettings = { ...DEFAULT_SETTINGS };
    if (rawSettings) {
      settings = { ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) };
    } else {
      // Carry over appearance & textScale seamlessly from earlier app installs
      const legacyRaw = localStorage.getItem(STORAGE_KEYS.legacySettings);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw);
        if (legacy && typeof legacy === 'object') {
          if (
            legacy.appearance === 'system' ||
            legacy.appearance === 'light' ||
            legacy.appearance === 'dark'
          ) {
            settings.appearance = legacy.appearance;
          }
          if (
            legacy.textScale === 'standard' ||
            legacy.textScale === 'large' ||
            legacy.textScale === 'xlarge'
          ) {
            settings.textScale = legacy.textScale;
          }
          if (typeof legacy.soundEnabled === 'boolean') {
            settings.soundEnabled = legacy.soundEnabled;
          }
        }
      }
    }

    const parsedProjects: ProjectItem[] = rawProjects ? JSON.parse(rawProjects) : [];
    const parsedPlatforms: PlatformMeta[] = rawPlatforms ? JSON.parse(rawPlatforms) : [];

    return {
      projects: Array.isArray(parsedProjects) ? parsedProjects : [],
      customPlatforms: Array.isArray(parsedPlatforms) ? parsedPlatforms : [],
      settings,
    };
  } catch {
    return {
      projects: [],
      customPlatforms: [],
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function saveProjects(projects: ProjectItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
  } catch {
    // Storage quota exceeded - ignore safely
  }
}

export function saveCustomPlatforms(platforms: PlatformMeta[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.customPlatforms, JSON.stringify(platforms));
  } catch {
    // ignore
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function buildBackupPayload(
  projects: ProjectItem[],
  customPlatforms: PlatformMeta[]
): VaultBackupPayload {
  return {
    app: 'MeowMemoProjectHub',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    projects,
    customPlatforms,
  };
}

export function parseBackupPayload(jsonText: string): {
  ok: boolean;
  projects?: ProjectItem[];
  customPlatforms?: PlatformMeta[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: '备份内容不是有效的 JSON 对象' };
    }
    const rawProjects = Array.isArray(parsed.projects) ? parsed.projects : null;
    if (!rawProjects) {
      return { ok: false, error: '未找到项目列表（projects 字段）' };
    }

    const now = Date.now();
    const sanitizedProjects: ProjectItem[] = rawProjects
      .filter(
        (item: unknown): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object' && typeof (item as Record<string, unknown>).url === 'string')
      )
      .map((item: Record<string, unknown>) => ({
        id: typeof item.id === 'string' && item.id.trim() ? item.id : generateId('prj'),
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim()
            : formatDisplayUrl(String(item.url)).host,
        platformId:
          typeof item.platformId === 'string' && item.platformId.trim()
            ? item.platformId
            : 'other',
        url: normalizeUrl(String(item.url)),
        secondaryLink:
          item.secondaryLink &&
          typeof item.secondaryLink === 'object' &&
          typeof (item.secondaryLink as Record<string, unknown>).url === 'string' &&
          String((item.secondaryLink as Record<string, unknown>).url).trim()
            ? {
                label:
                  typeof (item.secondaryLink as Record<string, unknown>).label === 'string' &&
                  String((item.secondaryLink as Record<string, unknown>).label).trim()
                    ? String((item.secondaryLink as Record<string, unknown>).label).trim()
                    : '附属链接',
                url: normalizeUrl(String((item.secondaryLink as Record<string, unknown>).url)),
              }
            : undefined,
        description: typeof item.description === 'string' ? item.description.trim() : '',
        tags: Array.isArray(item.tags)
          ? item.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
          : [],
        starred: Boolean(item.starred),
        visitCount: typeof item.visitCount === 'number' ? item.visitCount : 0,
        lastVisitedAt: typeof item.lastVisitedAt === 'number' ? item.lastVisitedAt : undefined,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : now,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : now,
      }));

    const rawPlatforms = Array.isArray(parsed.customPlatforms) ? parsed.customPlatforms : [];
    const sanitizedPlatforms: PlatformMeta[] = rawPlatforms
      .filter(
        (p: unknown): p is Record<string, unknown> =>
          Boolean(p && typeof p === 'object' && typeof (p as Record<string, unknown>).name === 'string')
      )
      .map((p: Record<string, unknown>) => ({
        id: typeof p.id === 'string' && p.id.trim() ? p.id : generateId('plt'),
        name: String(p.name).trim(),
        description: typeof p.description === 'string' ? p.description : '自定义项目平台',
        iconKey: (typeof p.iconKey === 'string' ? p.iconKey : 'globe') as PlatformMeta['iconKey'],
        accentLight: typeof p.accentLight === 'string' ? p.accentLight : '#005FD9',
        accentDark: typeof p.accentDark === 'string' ? p.accentDark : '#5DA3FF',
        isCustom: true,
        urlPlaceholder:
          typeof p.urlPlaceholder === 'string' ? p.urlPlaceholder : 'https://example.com',
      }));

    return {
      ok: true,
      projects: sanitizedProjects,
      customPlatforms: sanitizedPlatforms,
    };
  } catch {
    return { ok: false, error: 'JSON 解析失败，请确认粘贴或选择了完整备份文件' };
  }
}

export function formatRelativeDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1 && diffMs >= 0) return '刚刚';
  if (diffMin < 60 && diffMs >= 0) return `${diffMin} 分钟前`;

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  if (isSameDay) return `今天 ${hh}:${mm}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return `昨天 ${hh}:${mm}`;

  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (date.getFullYear() === now.getFullYear()) {
    return `${month}月${day}日`;
  }
  return `${date.getFullYear()}/${month}/${day}`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = 'application/json;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function playSoftFeedbackTone(kind: 'save' | 'star' | 'copy' = 'save'): void {
  requestAnimationFrame(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (kind === 'star') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.08);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (kind === 'copy') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    } catch {
      // ignore WebAudio restrictions
    }
  });
}
