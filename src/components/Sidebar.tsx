import React from 'react';
import {
  FolderKanban,
  HardDrive,
  LayoutGrid,
  Plus,
  Settings2,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  APP_NAME_EN,
  APP_NAME_ZH,
  APP_VERSION,
  NavView,
  PlatformMeta,
} from '../types/project';
import { BUILTIN_PLATFORMS } from '../data/platforms';
import { getPlatformVars, PlatformIcon } from './icons/PlatformIcons';

interface SidebarProps {
  activeView: NavView;
  selectedPlatformId: string | null;
  platforms: PlatformMeta[];
  platformCounts: Record<string, number>;
  totalCount: number;
  starredCount: number;
  onSelectView: (view: NavView, platformId?: string | null) => void;
  onAddProject: (presetPlatformId?: string) => void;
  onOpenPlatformManager: () => void;
  onOpenSettings: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(
  ({
    activeView,
    selectedPlatformId,
    platforms,
    platformCounts,
    totalCount,
    starredCount,
    onSelectView,
    onAddProject,
    onOpenPlatformManager,
    onOpenSettings,
    isDrawer = false,
    onCloseDrawer,
  }) => {
    const closeIfDrawer = () => {
      if (isDrawer && onCloseDrawer) onCloseDrawer();
    };

    // Always show featured platforms (GitHub, 腾讯云) + any custom platform or platform with projects
    const sidebarPlatforms = platforms.filter(
      (p) => p.featured || p.isCustom || (platformCounts[p.id] ?? 0) > 0
    );

    const coreNav: {
      id: NavView;
      label: string;
      count?: number;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'all',
        label: '全部项目',
        count: totalCount,
        icon: <FolderKanban size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
      {
        id: 'starred',
        label: '星标常用',
        count: starredCount > 0 ? starredCount : undefined,
        icon: <Star size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
      {
        id: 'platforms',
        label: '常用平台',
        count: BUILTIN_PLATFORMS.length,
        icon: <LayoutGrid size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
    ];

    return (
      <aside
        className={`sidebar-pane ${isDrawer ? 'is-drawer' : 'is-desktop'}`}
        aria-label="项目库侧边栏"
      >
        <div className="sidebar-surface liquid-glass">
          <div className="sidebar-header">
            <button
              type="button"
              className="sidebar-brand-btn"
              onClick={() => {
                onOpenSettings();
                closeIfDrawer();
              }}
              title="关于与偏好设置"
            >
              <img
                src="./assets/icon-192.png"
                alt="MeowMemo 个人项目库图标"
                className="brand-icon-img"
              />
              <span style={{ minWidth: 0 }}>
                <span className="brand-title-zh">{APP_NAME_ZH}</span>
                <span className="brand-subtitle">
                  <span>{APP_NAME_EN}</span>
                  <span className="version-pill tabular-nums">v{APP_VERSION}</span>
                </span>
              </span>
            </button>

            {isDrawer && onCloseDrawer ? (
              <button
                type="button"
                className="glass-btn"
                onClick={onCloseDrawer}
                aria-label="关闭侧边栏"
              >
                <X size={20} strokeWidth={1.9} />
              </button>
            ) : (
              <button
                type="button"
                className="glass-btn"
                onClick={onOpenSettings}
                aria-label="备份与偏好设置"
                title="备份与偏好设置"
              >
                <Settings2 size={19} strokeWidth={1.85} />
              </button>
            )}
          </div>

          <div className="sidebar-primary-action">
            <button
              type="button"
              className="btn-prominent"
              style={{ width: '100%' }}
              onClick={() => {
                onAddProject(selectedPlatformId ?? undefined);
                closeIfDrawer();
              }}
            >
              <Plus size={19} strokeWidth={2.3} />
              <span>添加项目</span>
            </button>
          </div>

          <nav className="sidebar-scroll" aria-label="主导航">
            <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {coreNav.map((item) => {
                const isActive =
                  activeView === item.id &&
                  (item.id !== 'all' || selectedPlatformId === null);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      onSelectView(item.id, null);
                      closeIfDrawer();
                    }}
                  >
                    {isActive && <span className="sidebar-active-pill" aria-hidden="true" />}
                    <span style={{ display: 'inline-flex', color: 'inherit' }}>{item.icon}</span>
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span className="sidebar-count tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Platform Section */}
            <div className="sidebar-section-label">
              <span>部署平台</span>
              <button
                type="button"
                className="sidebar-inline-link"
                onClick={() => {
                  onOpenPlatformManager();
                  closeIfDrawer();
                }}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>管理</span>
              </button>
            </div>

            <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {sidebarPlatforms.map((platform) => {
                const isActive =
                  activeView === 'all' && selectedPlatformId === platform.id;
                const count = platformCounts[platform.id] ?? 0;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    role="listitem"
                    className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                    style={getPlatformVars(platform)}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      onSelectView('all', platform.id);
                      closeIfDrawer();
                    }}
                  >
                    {isActive && <span className="sidebar-active-pill" aria-hidden="true" />}
                    <span className="sidebar-platform-dot">
                      <PlatformIcon iconKey={platform.iconKey} size={17} />
                    </span>
                    <span className="sidebar-platform-name">{platform.name}</span>
                    <span className="sidebar-count tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <button
                type="button"
                className="sidebar-nav-item"
                onClick={() => {
                  onOpenSettings();
                  closeIfDrawer();
                }}
              >
                <HardDrive size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>备份与离线</span>
              </button>
            </div>
          </nav>
        </div>
      </aside>
    );
  }
);
