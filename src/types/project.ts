export const APP_VERSION = '1.0.1.5';
export const APP_NAME_ZH = '个人项目库';
export const APP_NAME_EN = 'MeowMemo';
export const APP_TAGLINE = 'Personal Project Hub';

export type AppearanceMode = 'system' | 'light' | 'dark';
export type TextScale = 'standard' | 'large' | 'xlarge';
export type LayoutMode = 'grid' | 'list';
export type SortOrder = 'updated' | 'visited' | 'name';
export type NavView = 'all' | 'platforms' | 'starred';

export type BuiltinPlatformId =
  | 'github'
  | 'tencent'
  | 'gitee'
  | 'vercel'
  | 'cloudflare'
  | 'aliyun'
  | 'other';

export type PlatformIconKey =
  | 'github'
  | 'tencent'
  | 'gitee'
  | 'vercel'
  | 'cloudflare'
  | 'aliyun'
  | 'globe'
  | 'server'
  | 'terminal'
  | 'layers'
  | 'sparkles';

export interface PlatformMeta {
  id: string;
  name: string;
  shortLabel?: string;
  description: string;
  iconKey: PlatformIconKey;
  accentLight: string;
  accentDark: string;
  featured?: boolean;
  isCustom?: boolean;
  urlPlaceholder: string;
}

export interface SecondaryLink {
  label: string;
  url: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  platformId: string;
  url: string;
  secondaryLink?: SecondaryLink;
  description: string;
  tags: string[];
  starred: boolean;
  visitCount: number;
  lastVisitedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  appearance: AppearanceMode;
  textScale: TextScale;
  soundEnabled: boolean;
  layoutMode: LayoutMode;
  sortOrder: SortOrder;
  lastBackupAt?: number;
}

export interface UndoEntry {
  id: string;
  label: string;
  projectsSnapshot: ProjectItem[];
  customPlatformsSnapshot: PlatformMeta[];
}

export interface VaultBackupPayload {
  app: 'MeowMemoProjectHub';
  version: string;
  exportedAt: string;
  projects: ProjectItem[];
  customPlatforms: PlatformMeta[];
}
