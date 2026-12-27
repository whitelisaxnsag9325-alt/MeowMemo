import React from 'react';
import {
  CalendarHeart,
  CheckCircle2,
  HardDrive,
  Layers,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { APP_NAME_EN, APP_NAME_ZH, APP_VERSION, NavSection } from '../types/memo';

interface SidebarProps {
  activeSection: NavSection;
  counts: {
    all: number;
    folded: number;
    todoCount: number;
    hasDueReminders: boolean;
    trash: number;
  };
  onSelectSection: (section: NavSection) => void;
  onCreateNote: () => void;
  onOpenSettings: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(
  ({
    activeSection,
    counts,
    onSelectSection,
    onCreateNote,
    onOpenSettings,
    isDrawer = false,
    onCloseDrawer,
  }) => {
    const navClick = (section: NavSection) => {
      onSelectSection(section);
      if (isDrawer && onCloseDrawer) onCloseDrawer();
    };

    const coreItems: {
      id: NavSection;
      label: string;
      count?: number;
      isAlert?: boolean;
      icon: React.ReactNode;
    }[] = [
      {
        id: 'all',
        label: '全部备忘',
        count: counts.all,
        icon: <Layers size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
      {
        id: 'reminders',
        label: '待办',
        count: counts.todoCount > 0 ? counts.todoCount : undefined,
        isAlert: counts.hasDueReminders,
        icon: <CheckCircle2 size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
      {
        id: 'folded',
        label: '置顶收藏',
        count: counts.folded > 0 ? counts.folded : undefined,
        icon: (
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 4.8C5 3.8 5.8 3 6.8 3H14.5L19 7.5V19.2C19 20.2 18.2 21 17.2 21H6.8C5.8 21 5 20.2 5 19.2V4.8Z"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinejoin="round"
            />
            <path d="M14 3V8H19" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round" />
          </svg>
        ),
      },
      {
        id: 'calendar',
        label: '手帐日历',
        icon: <CalendarHeart size={19} strokeWidth={1.85} aria-hidden="true" />,
      },
    ];

    return (
      <aside
        className={`sidebar-pane ${isDrawer ? 'is-drawer' : 'is-desktop'}`}
        aria-label="主导航侧边栏"
      >
        <div className="sidebar-surface liquid-glass">
          {/* Clean Brand Header */}
          <div className="sidebar-header">
            <button
              type="button"
              className="sidebar-brand-btn"
              onClick={onOpenSettings}
              title="关于喵喵备忘与偏好设置"
            >
              <img src="./assets/icon-192.png" alt="喵喵备忘图标" className="brand-icon-img" />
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
                aria-label="偏好设置与关于"
                title="偏好设置与关于"
              >
                <Settings2 size={19} strokeWidth={1.85} />
              </button>
            )}
          </div>

          {/* Single Clear Prominent Primary Action */}
          <div className="sidebar-primary-action">
            <button
              type="button"
              className="btn-prominent"
              style={{ width: '100%' }}
              onClick={() => {
                onCreateNote();
                if (isDrawer && onCloseDrawer) onCloseDrawer();
              }}
            >
              <Plus size={19} strokeWidth={2.3} />
              <span>新建备忘</span>
            </button>
          </div>

          <nav className="sidebar-scroll" aria-label="主导航">
            {/* 4 Crystal-Clear Core Views (Zero category clutter) */}
            <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {coreItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navClick(item.id)}
                  >
                    {isActive && <span className="sidebar-active-pill" aria-hidden="true" />}
                    <span style={{ display: 'inline-flex', color: 'inherit' }}>{item.icon}</span>
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span
                        className={`sidebar-count tabular-nums ${item.isAlert ? 'is-alert' : ''}`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Quiet Backup & Trash Shortcuts */}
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
                  if (isDrawer && onCloseDrawer) onCloseDrawer();
                }}
              >
                <HardDrive size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>备份与离线</span>
              </button>
              <button
                type="button"
                className={`sidebar-nav-item ${activeSection === 'trash' ? 'is-active' : ''}`}
                aria-current={activeSection === 'trash' ? 'page' : undefined}
                onClick={() => navClick('trash')}
              >
                {activeSection === 'trash' && (
                  <span className="sidebar-active-pill" aria-hidden="true" />
                )}
                <Trash2 size={18} strokeWidth={1.85} aria-hidden="true" />
                <span>废纸篓</span>
                {counts.trash > 0 && (
                  <span className="sidebar-count tabular-nums">{counts.trash}</span>
                )}
              </button>
            </div>
          </nav>
        </div>
      </aside>
    );
  }
);
