import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  Folder,
  FolderPlus,
  HardDrive,
  Heart,
  Layers,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { APP_NAME_EN, APP_NAME_ZH, APP_VERSION, NavSection, Notebook } from '../types/memo';
import { GoldenBellIcon } from './icons/MeowArtwork';

interface SidebarProps {
  activeSection: NavSection;
  activeNotebookId: string | null;
  notebooks: Notebook[];
  counts: {
    all: number;
    folded: number;
    reminders: number;
    openTasks: number;
    trash: number;
    byNotebook: Record<string, number>;
  };
  onSelectSection: (section: NavSection, notebookId?: string | null) => void;
  onCreateNote: () => void;
  onCreateNotebook: (name: string) => void;
  onOpenSettings: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

function NotebookGlyph({ icon }: { icon: Notebook['icon'] }) {
  const props = { size: 18, strokeWidth: 1.85, 'aria-hidden': true as const };
  switch (icon) {
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'check':
      return <CheckCircle2 {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    default:
      return <Folder {...props} />;
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  activeNotebookId,
  notebooks,
  counts,
  onSelectSection,
  onCreateNote,
  onCreateNotebook,
  onOpenSettings,
  isDrawer = false,
  onCloseDrawer,
}) => {
  const [creatingNb, setCreatingNb] = useState(false);
  const [newNbName, setNewNbName] = useState('');

  const handleSubmitNotebook = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNbName.trim();
    if (!trimmed) return;
    onCreateNotebook(trimmed);
    setNewNbName('');
    setCreatingNb(false);
  };

  const navClick = (section: NavSection, nbId?: string | null) => {
    onSelectSection(section, nbId ?? null);
    if (isDrawer && onCloseDrawer) onCloseDrawer();
  };

  const actionableCount = counts.reminders + counts.openTasks;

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
      label: '待办与提醒',
      count: actionableCount > 0 ? actionableCount : undefined,
      isAlert: counts.reminders > 0,
      icon: <GoldenBellIcon size={19} filled={counts.reminders > 0} />,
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
            <span>新建一页备忘</span>
          </button>
        </div>

        <nav className="sidebar-scroll" aria-label="备忘分组">
          {/* 4 Crystal-Clear Core Views */}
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
                  {isActive && (
                    <motion.span
                      layoutId={isDrawer ? 'sidebar-pill-drawer' : 'sidebar-pill-desktop'}
                      className="sidebar-active-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <span
                    style={{
                      display: 'inline-flex',
                      color:
                        item.id === 'reminders' && counts.reminders > 0
                          ? 'var(--signal-bell)'
                          : 'inherit',
                    }}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span className={`sidebar-count tabular-nums ${item.isAlert ? 'is-alert' : ''}`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Clean Folders Section */}
          <div className="sidebar-section-label">
            <span>手帐分类</span>
            <button
              type="button"
              className="glass-btn"
              style={{ minWidth: 36, minHeight: 36, padding: '4px 8px', fontSize: '0.8rem' }}
              onClick={() => setCreatingNb((v) => !v)}
              aria-label="新建分类"
            >
              <FolderPlus size={16} strokeWidth={1.9} />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {creatingNb && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleSubmitNotebook}
                style={{ overflow: 'hidden', padding: '0 4px 10px' }}
              >
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    value={newNbName}
                    onChange={(e) => setNewNbName(e.target.value)}
                    placeholder="分类名称…"
                    autoFocus
                    maxLength={16}
                    aria-label="新分类名称"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      minHeight: 40,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--surface-content)',
                      fontSize: '0.88rem',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-prominent"
                    style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.84rem' }}
                  >
                    添加
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {notebooks.map((nb) => {
              const isActive = activeSection === 'notebook' && activeNotebookId === nb.id;
              const nbCount = counts.byNotebook[nb.id] ?? 0;
              return (
                <button
                  key={nb.id}
                  type="button"
                  className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navClick('notebook', nb.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId={isDrawer ? 'sidebar-pill-drawer' : 'sidebar-pill-desktop'}
                      className="sidebar-active-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <NotebookGlyph icon={nb.icon} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {nb.name}
                  </span>
                  {nbCount > 0 && <span className="sidebar-count tabular-nums">{nbCount}</span>}
                </button>
              );
            })}
          </div>

          {/* Quiet Trash & Backup Shortcuts */}
          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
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
                <motion.span
                  layoutId={isDrawer ? 'sidebar-pill-drawer' : 'sidebar-pill-desktop'}
                  className="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                />
              )}
              <Trash2 size={18} strokeWidth={1.85} aria-hidden="true" />
              <span>废纸篓</span>
              {counts.trash > 0 && <span className="sidebar-count tabular-nums">{counts.trash}</span>}
            </button>
          </div>
        </nav>
      </div>
    </aside>
  );
};
