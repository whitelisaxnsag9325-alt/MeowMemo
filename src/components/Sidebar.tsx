import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarHeart,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  Hash,
  Heart,
  Layers,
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
  activeTag: string | null;
  notebooks: Notebook[];
  counts: {
    all: number;
    folded: number;
    reminders: number;
    trash: number;
    byNotebook: Record<string, number>;
  };
  allTags: { tag: string; count: number }[];
  onSelectSection: (section: NavSection, notebookId?: string | null) => void;
  onSelectTag: (tag: string | null) => void;
  onCreateNotebook: (name: string) => void;
  onDeleteNotebook: (id: string) => void;
  onOpenSettings: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

function NotebookGlyph({ icon }: { icon: Notebook['icon'] }) {
  const props = { size: 16, strokeWidth: 1.85, 'aria-hidden': true as const };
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
  activeTag,
  notebooks,
  counts,
  allTags,
  onSelectSection,
  onSelectTag,
  onCreateNotebook,
  onDeleteNotebook,
  onOpenSettings,
  isDrawer = false,
  onCloseDrawer,
}) => {
  const [notebooksExpanded, setNotebooksExpanded] = useState(true);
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
    onSelectTag(null);
    onSelectSection(section, nbId ?? null);
    if (isDrawer && onCloseDrawer) onCloseDrawer();
  };

  const smartItems: {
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
      icon: <Layers size={17} strokeWidth={1.85} aria-hidden="true" />,
    },
    {
      id: 'folded',
      label: '折角收藏',
      count: counts.folded,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
      id: 'reminders',
      label: '铃铛提醒',
      count: counts.reminders,
      isAlert: counts.reminders > 0,
      icon: <GoldenBellIcon size={17} filled={counts.reminders > 0} />,
    },
    {
      id: 'calendar',
      label: '情绪日历',
      icon: <CalendarHeart size={17} strokeWidth={1.85} aria-hidden="true" />,
    },
    {
      id: 'trash',
      label: '废纸篓',
      count: counts.trash > 0 ? counts.trash : undefined,
      icon: <Trash2 size={17} strokeWidth={1.85} aria-hidden="true" />,
    },
  ];

  return (
    <aside
      className={`sidebar-pane ${isDrawer ? 'is-drawer' : 'is-desktop'}`}
      aria-label="主导航侧边栏"
    >
      <div className="sidebar-surface liquid-glass">
        {/* Quiet Brand Lockup + Settings trigger */}
        <div style={{ display: 'flex', alignItems: 'center', paddingRight: 8 }}>
          <button
            type="button"
            className="sidebar-brand-btn"
            onClick={onOpenSettings}
            title="关于喵喵备忘与偏好设置"
          >
            <img
              src="./assets/icon-192.png"
              alt="喵喵备忘图标"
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
              <X size={18} strokeWidth={1.9} />
            </button>
          ) : (
            <button
              type="button"
              className="glass-btn"
              onClick={onOpenSettings}
              aria-label="设置与关于"
              title="设置与关于"
            >
              <Settings2 size={17} strokeWidth={1.85} />
            </button>
          )}
        </div>

        <nav className="sidebar-scroll" aria-label="备忘分组">
          {/* Top-level Smart Views */}
          <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {smartItems.map((item) => {
              const isActive = activeSection === item.id && !activeTag;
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

          {/* Custom Notebooks (Collapsible disclosure per sidebars.md) */}
          <div className="sidebar-section-label">
            <button
              type="button"
              onClick={() => setNotebooksExpanded((v) => !v)}
              aria-expanded={notebooksExpanded}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                border: 'none',
                background: 'transparent',
                padding: 0,
                cursor: 'pointer',
                color: 'inherit',
                font: 'inherit',
              }}
            >
              {notebooksExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>手帐本</span>
            </button>

            <button
              type="button"
              className="glass-btn"
              style={{ minWidth: 26, minHeight: 26, padding: 4 }}
              onClick={() => {
                setNotebooksExpanded(true);
                setCreatingNb((v) => !v);
              }}
              aria-label="新建手帐本"
              title="新建手帐本"
            >
              <FolderPlus size={14} strokeWidth={1.9} />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {creatingNb && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleSubmitNotebook}
                style={{ overflow: 'hidden', padding: '0 6px 8px' }}
              >
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    value={newNbName}
                    onChange={(e) => setNewNbName(e.target.value)}
                    placeholder="手帐本名称…"
                    autoFocus
                    maxLength={18}
                    aria-label="新手帐本名称"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--surface-content)',
                      fontSize: '0.82rem',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-prominent"
                    style={{ minHeight: 30, padding: '4px 10px', fontSize: '0.78rem' }}
                  >
                    添加
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <AnimatePresence initial={false}>
            {notebooksExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 2 }}
              >
                {notebooks.map((nb) => {
                  const isActive =
                    activeSection === 'notebook' && activeNotebookId === nb.id && !activeTag;
                  const nbCount = counts.byNotebook[nb.id] ?? 0;
                  return (
                    <div
                      key={nb.id}
                      style={{ position: 'relative', display: 'flex', alignItems: 'center' }}
                      className="nb-row-group"
                    >
                      <button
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
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {nb.name}
                        </span>
                        <span className="sidebar-count tabular-nums">{nbCount}</span>
                      </button>
                      {notebooks.length > 1 && !nb.id.startsWith('nb-daily') && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNotebook(nb.id);
                          }}
                          aria-label={`删除手帐本 ${nb.name}`}
                          title="删除手帐本"
                          style={{
                            position: 'absolute',
                            right: 28,
                            border: 'none',
                            background: 'transparent',
                            color: 'var(--ink-tertiary)',
                            cursor: 'pointer',
                            padding: 4,
                            opacity: 0.55,
                          }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Tag Filter Cloud */}
          {allTags.length > 0 && (
            <>
              <div className="sidebar-section-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Hash size={13} aria-hidden="true" />
                  <span>标签索引</span>
                </span>
                {activeTag && (
                  <button
                    type="button"
                    onClick={() => onSelectTag(null)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--accent)',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    清除
                  </button>
                )}
              </div>
              <div className="sidebar-tag-cloud">
                {allTags.map(({ tag, count }) => {
                  const isActive = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`tag-filter-chip ${isActive ? 'is-active' : ''}`}
                      onClick={() => {
                        onSelectTag(isActive ? null : tag);
                        if (isDrawer && onCloseDrawer) onCloseDrawer();
                      }}
                    >
                      <span>#{tag}</span>
                      <span className="tabular-nums" style={{ opacity: 0.68 }}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </nav>
      </div>
    </aside>
  );
};
