import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckSquare,
  FileText,
  Lock,
  Menu,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { NavSection, Note } from '../types/memo';
import { formatRelativeDate, formatReminderTime, getNoteDisplayTitle } from '../utils/storage';
import { parseQuickCapture } from '../utils/quickParse';
import { CheckProgressRing, FoldedCornerToggle, GoldenBellIcon } from './icons/MeowArtwork';
import { SwipeableNoteRow } from './SwipeableNoteRow';

interface NoteListProps {
  title: string;
  section: NavSection;
  notes: Note[];
  selectedNoteId: string | null;
  freshNoteId?: string | null;
  searchQuery: string;
  showSidebarToggle: boolean;
  mobileHidden: boolean;
  onSearchChange: (q: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onQuickCapture: (text: string, asChecklist: boolean, dueAt?: number) => void;
  onToggleFold: (id: string) => void;
  onTrashNote: (id: string) => void;
  onRestoreNote: (id: string) => void;
  onPermanentDeleteNote: (id: string) => void;
  onEmptyTrash: () => void;
  onToggleSidebar: () => void;
}

function stripPreviewText(text: string): string {
  return text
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
  selectedNoteId,
  freshNoteId = null,
  searchQuery,
  showSidebarToggle,
  mobileHidden,
  onSearchChange,
  onSelectNote,
  onCreateNote,
  onQuickCapture,
  onToggleFold,
  onTrashNote,
  onRestoreNote,
  onPermanentDeleteNote,
  onEmptyTrash,
  onToggleSidebar,
}) => {
  const [quickText, setQuickText] = useState('');
  const [quickAsTodo, setQuickAsTodo] = useState(false);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

  const parsedQuick = useMemo(() => parseQuickCapture(quickText), [quickText]);
  const isTrash = section === 'trash';

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    onQuickCapture(parsedQuick.cleanText || quickText.trim(), quickAsTodo, parsedQuick.dueAt);
    setQuickText('');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <section
      className={`list-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
      aria-label="备忘列表"
    >
      {/* Calm Floating Top Header + Spacious Search */}
      <div className="scroll-edge-top">
        <div className="list-header-bar liquid-glass">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            {showSidebarToggle && (
              <button
                type="button"
                className="glass-btn"
                onClick={onToggleSidebar}
                aria-label="打开或收起侧边栏"
                title="侧边栏"
              >
                <Menu size={20} strokeWidth={1.9} />
              </button>
            )}
            <h1 className="list-pane-title">{title}</h1>
            <span
              className="tabular-nums"
              style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)', fontWeight: 600 }}
            >
              {notes.length}
            </span>
          </div>

          {isTrash && notes.length > 0 ? (
            <button
              type="button"
              className="btn-destructive"
              onClick={onEmptyTrash}
              style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.86rem' }}
            >
              <Trash2 size={16} />
              <span>清空废纸篓</span>
            </button>
          ) : (
            !isTrash && (
              <button
                type="button"
                className="glass-btn"
                onClick={onCreateNote}
                aria-label="新建空白页"
                title="新建空白页"
              >
                <Plus size={19} strokeWidth={2.2} />
                <span>新建</span>
              </button>
            )
          )}
        </div>

        {/* Clean 44px Search Bar */}
        <div className="search-capsule liquid-glass-pill">
          <Search size={17} strokeWidth={1.9} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`搜索「${title}」…`}
            aria-label="搜索备忘"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="清除搜索"
              className="glass-btn"
              style={{ minWidth: 32, minHeight: 32, padding: 4 }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* 1-Second Smart Quick Capture Box (Practicality Booster!) */}
      {!isTrash && !searchQuery && (
        <form className="quick-capture-card" onSubmit={handleQuickSubmit}>
          <input
            type="text"
            className="quick-capture-input"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="一秒速记… 试试输入「今晚8点 买牛奶」"
            aria-label="一秒速记输入框"
          />

          <AnimatePresence>
            {parsedQuick.timeLabel && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden', paddingTop: 8 }}
              >
                <span className="card-meta-pill is-reminder">
                  <GoldenBellIcon size={14} ringing />
                  <span>自动设提醒：{parsedQuick.timeLabel}</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="quick-capture-footer">
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`quick-mode-chip ${!quickAsTodo ? 'is-active' : ''}`}
                onClick={() => setQuickAsTodo(false)}
              >
                <FileText size={15} />
                <span>随手记</span>
              </button>
              <button
                type="button"
                className={`quick-mode-chip ${quickAsTodo ? 'is-active' : ''}`}
                onClick={() => setQuickAsTodo(true)}
              >
                <CheckSquare size={15} />
                <span>待办项</span>
              </button>
            </div>

            <button
              type="submit"
              className="btn-prominent"
              disabled={!quickText.trim()}
              aria-label="确认新建速记"
              style={{
                minHeight: 38,
                padding: '6px 15px',
                fontSize: '0.86rem',
                opacity: quickText.trim() ? 1 : 0.48,
              }}
            >
              <Check size={17} strokeWidth={2.5} />
              <span>新建</span>
            </button>
          </div>
        </form>
      )}

      {/* Calm, Uncluttered Tactile Note Cards with Apple HIG Swipe-to-Delete */}
      <div
        className="list-scroll"
        onScroll={() => {
          if (openSwipeId) setOpenSwipeId(null);
        }}
      >
        {notes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              textAlign: 'center',
              padding: '52px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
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
              <Sparkles size={26} strokeWidth={1.7} />
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 680, color: 'var(--ink-primary)' }}>
              {searchQuery
                ? '没有找到匹配的备忘'
                : isTrash
                  ? '废纸篓干干净净'
                  : section === 'folded'
                    ? '还没有置顶收藏的纸页'
                    : '写下你的第一条备忘吧'}
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)', maxWidth: 270 }}>
              {searchQuery
                ? '可以试试其他关键词，或清空搜索框查看全部记录。'
                : isTrash
                  ? '删除的备忘会暂存在这里，随时可以一键恢复。'
                  : section === 'folded'
                    ? '轻点任意备忘卡片右上角的猫耳折角，即可将它置顶收藏。'
                    : '直接在上方一秒速记框输入内容，或点击下方按钮新建完整页面。'}
            </p>
            {!isTrash && !searchQuery && (
              <button type="button" className="btn-prominent" onClick={onCreateNote}>
                <Plus size={18} strokeWidth={2.2} />
                <span>新建一页备忘</span>
              </button>
            )}
          </motion.div>
        ) : (
          <div className="list-stack">
            {notes.map((note) => {
              const isSelected = note.id === selectedNoteId;
              const doneCount = note.checklist.filter((c) => c.done).length;
              const totalCount = note.checklist.length;
              const reminderInfo =
                note.reminder && !note.reminder.completed
                  ? formatReminderTime(note.reminder.dueAt)
                  : null;
              const displayTitle = getNoteDisplayTitle(note);
              const excerpt = note.locked
                ? '已开启私密锁保护，点击后输入口令查看。'
                : stripPreviewText(note.content) ||
                  (totalCount > 0 ? note.checklist.map((c) => c.text).slice(0, 2).join(' · ') : '');
              const showExcerpt = Boolean(excerpt && excerpt !== displayTitle);

              return (
                <SwipeableNoteRow
                  key={note.id}
                  disabled={isTrash}
                  isOpen={openSwipeId === note.id}
                  onOpenChange={(open) => setOpenSwipeId(open ? note.id : null)}
                  onDelete={() => {
                    setOpenSwipeId(null);
                    onTrashNote(note.id);
                  }}
                  onTap={() => {
                    setOpenSwipeId(null);
                    onSelectNote(note.id);
                  }}
                >
                  <article
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectNote(note.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    className={`note-card note-list-card paper-surface paper-tone-${note.paperTone} ${
                      isSelected ? 'is-selected' : ''
                    } ${note.folded ? 'is-folded' : ''} ${freshNoteId === note.id ? 'is-fresh-arrival' : ''}`}
                  >
                    {!isTrash && (
                      <FoldedCornerToggle
                        folded={note.folded}
                        onToggle={(e) => {
                          e.stopPropagation();
                          onToggleFold(note.id);
                        }}
                      />
                    )}

                    <h2 className="note-card-title">
                      {note.locked && (
                        <Lock
                          size={15}
                          style={{
                            display: 'inline',
                            verticalAlign: '-2px',
                            marginRight: 6,
                            color: 'var(--accent)',
                          }}
                        />
                      )}
                      {displayTitle}
                    </h2>

                    {showExcerpt && <p className="note-card-excerpt">{excerpt}</p>}

                    <div className="note-card-footer">
                      <span className="tabular-nums">{formatRelativeDate(note.updatedAt)}</span>

                      {totalCount > 0 && (
                        <span className="card-meta-pill">
                          <CheckProgressRing done={doneCount} total={totalCount} size={16} />
                        </span>
                      )}

                      {reminderInfo && (
                        <span
                          className={`card-meta-pill tabular-nums ${
                            reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                          }`}
                        >
                          <GoldenBellIcon size={14} ringing={reminderInfo.soon || reminderInfo.overdue} />
                          <span>{reminderInfo.text}</span>
                        </span>
                      )}
                    </div>

                    {isTrash && (
                      <div
                        style={{ display: 'flex', gap: 10, marginTop: 14 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                          onClick={() => onRestoreNote(note.id)}
                        >
                          <RotateCcw size={15} />
                          <span>恢复</span>
                        </button>
                        <button
                          type="button"
                          className="btn-destructive"
                          style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                          onClick={() => onPermanentDeleteNote(note.id)}
                        >
                          <Trash2 size={15} />
                          <span>永久删除</span>
                        </button>
                      </div>
                    )}
                  </article>
                </SwipeableNoteRow>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
