import { AppSettings, PlatformIconKey, PlatformMeta } from '../types/project';

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  textScale: 'standard',
  soundEnabled: true,
  layoutMode: 'grid',
  sortOrder: 'updated',
};

export const BUILTIN_PLATFORMS: PlatformMeta[] = [
  {
    id: 'github',
    name: 'GitHub',
    description: '代码仓库、Releases 与 GitHub Pages',
    iconKey: 'github',
    accentLight: '#1F2328',
    accentDark: '#E6EDF3',
    featured: true,
    urlPlaceholder: 'https://github.com/username/project',
  },
  {
    id: 'tencent',
    name: '腾讯云',
    description: '云服务器、CloudBase、COS 与 EdgeOne',
    iconKey: 'tencent',
    accentLight: '#0052D9',
    accentDark: '#529BFF',
    featured: true,
    urlPlaceholder: 'https://console.cloud.tencent.com/... 或项目域名',
  },
  {
    id: 'gitee',
    name: 'Gitee',
    description: '码云代码托管与国内镜像仓库',
    iconKey: 'gitee',
    accentLight: '#C71D23',
    accentDark: '#F67579',
    urlPlaceholder: 'https://gitee.com/username/project',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    description: '前端部署、Next.js 与预览域名',
    iconKey: 'vercel',
    accentLight: '#171717',
    accentDark: '#EDEDED',
    urlPlaceholder: 'https://my-project.vercel.app',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    description: 'Pages、Workers 与边缘域名服务',
    iconKey: 'cloudflare',
    accentLight: '#C8500A',
    accentDark: '#FF944D',
    urlPlaceholder: 'https://my-app.pages.dev',
  },
  {
    id: 'aliyun',
    name: '阿里云',
    description: 'ECS、函数计算与 OSS 站点',
    iconKey: 'aliyun',
    accentLight: '#CC5200',
    accentDark: '#FF9142',
    urlPlaceholder: 'https://ecs.console.aliyun.com/... 或项目域名',
  },
  {
    id: 'other',
    name: '其他网站',
    description: '独立域名、自建服务或工具链接',
    iconKey: 'globe',
    accentLight: '#49586E',
    accentDark: '#9EB2CC',
    urlPlaceholder: 'https://example.com',
  },
];

export const CUSTOM_PLATFORM_PALETTES: {
  id: string;
  label: string;
  light: string;
  dark: string;
}[] = [
  { id: 'cobalt', label: '工程蓝', light: '#005FD9', dark: '#5DA3FF' },
  { id: 'emerald', label: '翡翠绿', light: '#16794C', dark: '#52D296' },
  { id: 'indigo', label: '靛蓝紫', light: '#5343C7', dark: '#9B8EFF' },
  { id: 'amber', label: '琥珀橙', light: '#B85400', dark: '#FFA24C' },
  { id: 'crimson', label: '绯红莓', light: '#BE2F52', dark: '#FF7596' },
  { id: 'slate', label: '深岩灰', light: '#3D4B5E', dark: '#A6B7CD' },
];

export const CUSTOM_PLATFORM_ICONS: { key: PlatformIconKey; label: string }[] = [
  { key: 'globe', label: '网址' },
  { key: 'server', label: '服务器' },
  { key: 'terminal', label: '开发' },
  { key: 'layers', label: '应用' },
  { key: 'sparkles', label: 'AI / 工具' },
];

export function getAllPlatforms(customPlatforms: PlatformMeta[]): PlatformMeta[] {
  // Keep GitHub & 腾讯云 always first, then custom platforms before "其他网站"
  const featured = BUILTIN_PLATFORMS.filter((p) => p.featured);
  const regular = BUILTIN_PLATFORMS.filter((p) => !p.featured && p.id !== 'other');
  const other = BUILTIN_PLATFORMS.find((p) => p.id === 'other');
  return [...featured, ...regular, ...customPlatforms, ...(other ? [other] : [])];
}

export function findPlatform(
  platformId: string,
  customPlatforms: PlatformMeta[]
): PlatformMeta {
  const all = getAllPlatforms(customPlatforms);
  return (
    all.find((p) => p.id === platformId) ??
    BUILTIN_PLATFORMS[BUILTIN_PLATFORMS.length - 1]
  );
}

/**
 * Detect platform and suggest a clean project name from a pasted URL.
 */
export function inferFromUrl(rawUrl: string): {
  platformId?: string;
  suggestedName?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) return {};
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    let platformId: string | undefined;
    let suggestedName: string | undefined;

    if (host === 'github.com' || host.endsWith('.github.io')) {
      platformId = 'github';
      if (host === 'github.com' && segments.length >= 2) {
        suggestedName = decodeURIComponent(segments[1].replace(/\.git$/i, ''));
      } else if (host.endsWith('.github.io')) {
        suggestedName = segments[0]
          ? decodeURIComponent(segments[0])
          : host.replace(/\.github\.io$/, '');
      }
    } else if (
      host.includes('tencent.com') ||
      host.includes('qcloud.com') ||
      host.includes('myqcloud.com') ||
      host.includes('tcloudbase.com') ||
      host.includes('cloudbase') ||
      host.includes('edgeone') ||
      host.includes('cnb.cool')
    ) {
      platformId = 'tencent';
      const sub = host.split('.')[0];
      if (sub && sub !== 'console' && sub !== 'cloud' && sub !== 'www') {
        suggestedName = sub;
      } else if (segments.length > 0) {
        suggestedName = decodeURIComponent(segments[segments.length - 1]);
      }
    } else if (host === 'gitee.com' || host.endsWith('.gitee.io')) {
      platformId = 'gitee';
      if (host === 'gitee.com' && segments.length >= 2) {
        suggestedName = decodeURIComponent(segments[1].replace(/\.git$/i, ''));
      }
    } else if (host.endsWith('.vercel.app') || host === 'vercel.com') {
      platformId = 'vercel';
      if (host.endsWith('.vercel.app')) {
        suggestedName = host.replace(/\.vercel\.app$/, '');
      } else if (segments.length >= 2) {
        suggestedName = decodeURIComponent(segments[1]);
      }
    } else if (
      host.endsWith('.pages.dev') ||
      host.endsWith('.workers.dev') ||
      host.includes('cloudflare.com')
    ) {
      platformId = 'cloudflare';
      if (host.endsWith('.pages.dev') || host.endsWith('.workers.dev')) {
        suggestedName = host.split('.')[0];
      }
    } else if (
      host.includes('aliyun.com') ||
      host.includes('aliyuncs.com') ||
      host.includes('alibabacloud.com')
    ) {
      platformId = 'aliyun';
    }

    if (!suggestedName && host) {
      const cleanHost = host.replace(/^www\./, '');
      const mainLabel = cleanHost.split('.')[0];
      if (mainLabel && mainLabel.length >= 2 && mainLabel !== 'console') {
        suggestedName = mainLabel;
      }
    }

    return { platformId, suggestedName };
  } catch {
    return {};
  }
}
