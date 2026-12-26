import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpDown,
  LayoutGrid,
  List,
  Lock,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  NavSection,
  Notebook,
  Note,
  SortOrder,
  ViewMode,
} from '../types/memo';
import { formatRelativeDate, formatReminderTime } from '../utils/storage';
import {
  CatMoodStamp,
  CheckProgressRing,
  FoldedCornerToggle,
  GoldenBellIcon,
  PaperclipOrnament,
} from './icons/MeowArtwork';

interface NoteListProps {
  title: string;
  section: NavSection;
  notes: Note[];
  notebooks: Notebook[];
  selectedNoteId: string | null;
  searchQuery: string;
  viewMode: ViewMode;
  sortOrder: SortOrder;
  showSidebarToggle: boolean;
  isBoardExpanded: boolean;
  mobileHidden: boolean;
  onSearchChange: (q: string) => void;
  onOpenCommandPalette: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeSortOrder: (sort: SortOrder) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onToggleFold: (id: string) => void;
  onTrashNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onPermanentDeleteNote: (id: string) => void;
  onEmptyTrash: () => void;
  onOpenReminder: (id: string) => void;
  onToggleSidebar: () => void;
}

const SORT_LABELS: Record<SortOrder, string> = {
  updated: '最近编辑',
  created: '创建时间',
  title: '标题排序',
};

function stripMarkdownPreview(md: string): string {
  return md
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/==(.*?)==/g, '$1')
    .replace(/\n+/g, ' ')
    .trim();
}

export const NoteList: React.FC<NoteListProps> = ({
  title,
  section,
  notes,
  notebooks,
  selectedNoteId,
  searchQuery,
  viewMode,
  sortOrder,
  showSidebarToggle,
  isBoardExpanded,
  mobileHidden,
  onSearchChange,
  onOpenCommandPalette,
  onChangeViewMode,
  onChangeSortOrder,
  onSelectNote,
  onCreateNote,
  onToggleFold,
  onTrashNote,
  onRestoreNote,
  onPermanentDeleteNote,
  onEmptyTrash,
  onOpenReminder,
  onToggleSidebar,
}) => {
  const notebookMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    notebooks.forEach((n) => (map[n.id] = n.name));
    return map;
  }, [notebooks]);

  const cycleSort = () => {
    const order: SortOrder[] = ['updated', 'created', 'title'];
    const next = order[(order.indexOf(sortOrder) + 1) % order.length];
    onChangeSortOrder(next);
  };

  const isTrash = section === 'trash';

  return (
    <section
      className={`list-pane ${isBoardExpanded ? 'is-board-expanded' : ''} ${
        mobileHidden ? 'mobile-hidden' : ''
      }`}
      aria-label="备忘列表"
    >
      {/* Floating Liquid Glass Header with Scroll Edge Feather Effect */}
      <div className="scroll-edge-top">
        <div className="list-header-bar liquid-glass">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {showSidebarToggle && (
              <button
                type="button"
                className="glass-btn"
                onClick={onToggleSidebar}
                aria-label="打开或收起侧边栏"
                title="侧边栏 (Ctrl+\)"
              >
                <Menu size={17} strokeWidth={1.9} />
              </button>
            )}
            <h1 className="list-pane-title">{title}</h1>
            <span
              className="tabular-nums"
              style={{
                fontSize: '0.76rem',
                color: 'var(--ink-tertiary)',
                fontWeight: 600,
              }}
            >
              {notes.length}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {!isTrash ? (
              <button
                type="button"
                className="btn-prominent"
                onClick={onCreateNote}
                style={{ minHeight: 32, padding: '6px 12px', fontSize: '0.82rem' }}
                title="新建备忘 (N)"
              >
                <Plus size={15} strokeWidth={2.3} />
                <span>新建</span>
              </button>
            ) : (
              notes.length > 0 && (
                <button
                  type="button"
                  className="btn-destructive"
                  onClick={onEmptyTrash}
                  style={{ minHeight: 32, padding: '5px 11px', fontSize: '0.8rem' }}
                >
                  <Trash2 size={14} />
                  <span>清空</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Floating Search Capsule + View/Sort Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, minWidth: 0 }}>
          <div className="search-capsule liquid-glass-pill" style={{ flex: '1 1 0%', minWidth: 0, marginTop: 0 }}>
            <Search size={14} strokeWidth={1.9} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`搜索「${title}」…`}
              aria-label="搜索备忘"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="清除搜索"
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ink-tertiary)',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'inline-flex',
                  flexShrink: 0,
                }}
              >
                <X size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="kbd-hint"
                onClick={onOpenCommandPalette}
                title="打开全局命令与搜索面板"
                style={{ cursor: 'pointer', flexShrink: 0 }}
              >
                ⌘K
              </button>
            )}
          </div>

          {/* Segmented List / Board Switch */}
          <div className="segmented-control" role="radiogroup" aria-label="视图切换" style={{ flexShrink: 0 }}>
            {(['list', 'board'] as ViewMode[]).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`segmented-option ${active ? 'is-active' : ''}`}
                  style={{ padding: '4px 7px', minHeight: 26 }}
                  onClick={() => onChangeViewMode(mode)}
                  title={mode === 'list' ? '精致列表视图' : '桌贴画廊视图'}
                  aria-label={mode === 'list' ? '精致列表视图' : '桌贴画廊视图'}
                >
                  {active && (
                    <motion.span
                      layoutId="list-view-seg"
                      className="segmented-thumb"
                      transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                    />
                  )}
                  {mode === 'list' ? <List size={14} /> : <LayoutGrid size={14} />}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="glass-btn liquid-glass-pill"
            style={{ minWidth: 32, minHeight: 32, padding: '0 7px', flexShrink: 0 }}
            onClick={cycleSort}
            title={`当前排序：${SORT_LABELS[sortOrder]}（点击切换）`}
            aria-label={`排序方式：${SORT_LABELS[sortOrder]}`}
          >
            <ArrowUpDown size={14} strokeWidth={1.9} />
          </button>
        </div>
      </div>

      {/* Scrollable Opaque Tactile Note Cards */}
      <div className="list-scroll">
        {notes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            style={{
              textAlign: 'center',
              padding: '56px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                background: 'var(--surface-content)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-card)',
                color: 'var(--accent)',
              }}
            >
              {section === 'reminders' ? (
                <GoldenBellIcon size={28} />
              ) : (
                <Sparkles size={26} strokeWidth={1.7} />
              )}
            </div>
            <div style={{ fontSize: '1rem', fontWeight: 650, color: 'var(--ink-primary)' }}>
              {searchQuery
                ? '没有找到匹配的备忘'
                : isTrash
                  ? '废纸篓干干净净'
                  : section === 'folded'
                    ? '还没有折角收藏的纸页'
                    : section === 'reminders'
                      ? '暂无待响的铃铛提醒'
                      : '展开你的第一页手帐吧'}
            </div>
            <p
              style={{
                margin: 0,
                fontSize: '0.84rem',
                color: 'var(--ink-secondary)',
                maxWidth: 260,
              }}
            >
              {searchQuery
                ? '试试更换关键词，或按 ⌘K 跨全部分组检索。'
                : isTrash
                  ? '删除的备忘会先静静收在这里，随时可以撤销还原。'
                  : section === 'folded'
                    ? '轻点任意卡片右上角折出小猫耳，重要内容就会常驻顶部。'
                    : '随手记下一段念头、一份清单，或挂上一枚准时提醒的小铃铛。'}
            </p>
            {!isTrash && !searchQuery && (
              <button type="button" className="btn-prominent" onClick={onCreateNote}>
                <Plus size={16} strokeWidth={2.2} />
                <span>写一页新备忘</span>
              </button>
            )}
          </motion.div>
        ) : (
          <div className={viewMode === 'board' ? 'board-grid' : 'list-stack'}>
            <AnimatePresence mode="popLayout">
              {notes.map((note, idx) => {
                const isSelected = note.id === selectedNoteId;
                const doneCount = note.checklist.filter((c) => c.done).length;
                const totalCount = note.checklist.length;
                const reminderInfo =
                  note.reminder && !note.reminder.completed
                    ? formatReminderTime(note.reminder.dueAt)
                    : null;
                const excerpt = note.locked
                  ? '此页已启用私密保护，解锁后查看正文内容。'
                  : stripMarkdownPreview(note.content);

                // Subtle organic tilt in artistic Board gallery mode (very gentle ±0.8deg, straightens on hover!)
                const subtleTilt =
                  viewMode === 'board' ? ((idx % 5) - 2) * 0.45 : 0;

                return (
                  <motion.article
                    key={note.id}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1, rotate: subtleTilt }}
                    exit={{ opacity: 0, scale: 0.94, y: -6 }}
                    whileHover={{
                      y: viewMode === 'board' ? -4 : -1.5,
                      rotate: 0,
                    }}
                    whileTap={{ scale: 0.99 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    onClick={() => onSelectNote(note.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNote(note.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    className={`note-card paper-surface paper-tone-${note.paperTone} paper-pattern-${note.paperPattern} ${
                      viewMode === 'board' ? 'board-card' : 'note-list-card'
                    } ${isSelected ? 'is-selected' : ''} ${note.folded ? 'is-folded' : ''}`}
                  >
                    {/* Signature Folded Cat-Ear Corner */}
                    {!isTrash && (
                      <FoldedCornerToggle
                        folded={note.folded}
                        onToggle={(e) => {
                          e.stopPropagation();
                          onToggleFold(note.id);
                        }}
                      />
                    )}

                    {/* Delicate rose-gold paperclip on Board cards that have attachments or checklists */}
                    {viewMode === 'board' && totalCount > 0 && !note.folded && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 10,
                          right: 12,
                          opacity: 0.85,
                          pointerEvents: 'none',
                        }}
                      >
                        <PaperclipOrnament size={18} />
                      </span>
                    )}

                    <div>
                      <h2
                        className="note-card-title"
                        style={{
                          fontFamily:
                            note.fontStyle === 'serif' ? 'var(--font-display)' : 'var(--font-ui)',
                        }}
                      >
                        {note.locked && (
                          <Lock
                            size={13}
                            style={{
                              display: 'inline',
                              verticalAlign: '-2px',
                              marginRight: 5,
                              color: 'var(--accent)',
                            }}
                          />
                        )}
                        {note.title || '无标题备忘'}
                      </h2>

                      {excerpt && <p className="note-card-excerpt">{excerpt}</p>}
                    </div>

                    <div className="note-card-footer">
                      <span className="tabular-nums">{formatRelativeDate(note.updatedAt)}</span>

                      {notebookMap[note.notebookId] && section !== 'notebook' && (
                        <span className="card-meta-pill">{notebookMap[note.notebookId]}</span>
                      )}

                      {totalCount > 0 && (
                        <span className="card-meta-pill">
                          <CheckProgressRing done={doneCount} total={totalCount} size={15} />
                        </span>
                      )}

                      {reminderInfo && (
                        <span
                          className={`card-meta-pill tabular-nums ${
                            reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                          }`}
                        >
                          <GoldenBellIcon size={13} ringing={reminderInfo.soon || reminderInfo.overdue} />
                          <span>{reminderInfo.text}</span>
                        </span>
                      )}

                      {note.mood && <CatMoodStamp mood={note.mood} size={19} />}
                    </div>

                    {/* Contextual Hover / Keyboard Focus Actions */}
                    <div
                      className="note-card-hover-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!isTrash ? (
                        <>
                          <button
                            type="button"
                            className="mini-action-btn"
                            onClick={() => onOpenReminder(note.id)}
                            title="设定铃铛提醒"
                            aria-label="设定铃铛提醒"
                          >
                            <GoldenBellIcon size={14} filled={Boolean(reminderInfo)} />
                          </button>
                          <button
                            type="button"
                            className="mini-action-btn is-danger"
                            onClick={() => onTrashNote(note.id)}
                            title="移入废纸篓"
                            aria-label="移入废纸篓"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="mini-action-btn"
                            onClick={() => onRestoreNote(note.id)}
                            title="恢复备忘"
                            aria-label="恢复备忘"
                          >
                            <RotateCcw size={14} />
                          </button>
                          <button
                            type="button"
                            className="mini-action-btn is-danger"
                            onClick={() => onPermanentDeleteNote(note.id)}
                            title="永久删除"
                            aria-label="永久删除"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
};
