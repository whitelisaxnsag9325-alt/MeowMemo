import React, { useMemo, useState } from 'react';
import { Check, Lock, Menu, Plus, RotateCcw, Search, Sparkles, Trash2, X } from 'lucide-react';
import { NavSection, Note } from '../types/memo';
import { formatRelativeDate, formatReminderTime, getNoteDisplayTitle } from '../utils/storage';
import { parseQuickCapture } from '../utils/quickParse';
import { FoldedCornerToggle, GoldenBellIcon } from './icons/MeowArtwork';
import { SwipeableNoteRow } from './SwipeableNoteRow';

interface NoteListProps {
  title: string;
  section: NavSection;
  notes: Note[];
  hasCreatedNote: boolean;
  selectedNoteId: string | null;
  freshNoteId?: string | null;
  searchQuery: string;
  showSidebarToggle: boolean;
  mobileHidden: boolean;
  onSearchChange: (q: string) => void;
  onSelectNote: (id: string) => void;
  onCreateNote: () => void;
  onQuickCapture: (text: string, dueAt?: number) => void;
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

export const NoteList: React.FC<NoteListProps> = React.memo(
  ({
    title,
    section,
    notes,
    hasCreatedNote,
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
    const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

    const parsedQuick = useMemo(() => parseQuickCapture(quickText), [quickText]);
    const isTrash = section === 'trash';

    const handleQuickSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!quickText.trim()) return;
      onQuickCapture(parsedQuick.cleanText || quickText.trim(), parsedQuick.dueAt);
      setQuickText('');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    return (
      <section
        className={`list-pane ios-view-enter ${mobileHidden ? 'mobile-hidden' : ''}`}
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
                  aria-label="新建备忘"
                  title="新建备忘"
                >
                  <Plus size={19} strokeWidth={2.2} />
                  <span>新建</span>
                </button>
              )
            )}
          </div>

          {/* Clean 44px Search Bar */}
          <div className="search-capsule liquid-glass-pill">
            <Search
              size={17}
              strokeWidth={1.9}
              style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }}
            />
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

        {/* Pure Memo 1-Second Quick Capture (Completely separate from Todo!) */}
        {!isTrash && !searchQuery && (
          <form className="quick-capture-card" onSubmit={handleQuickSubmit}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="text"
                className="quick-capture-input"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder="一秒速记…"
                aria-label="一秒速记输入框"
                style={{ flex: 1, minWidth: 0, minHeight: 38 }}
              />
              <button
                type="submit"
                className="btn-prominent"
                disabled={!quickText.trim()}
                aria-label="确认新建速记"
                style={{
                  minHeight: 38,
                  padding: '6px 15px',
                  fontSize: '0.86rem',
                  flexShrink: 0,
                  opacity: quickText.trim() ? 1 : 0.45,
                }}
              >
                <Check size={17} strokeWidth={2.5} />
                <span>新建</span>
              </button>
            </div>

            {parsedQuick.timeLabel && (
              <div style={{ paddingTop: 8 }}>
                <span className="card-meta-pill is-reminder">
                  <GoldenBellIcon size={14} ringing />
                  <span>提醒：{parsedQuick.timeLabel}</span>
                </span>
              </div>
            )}
          </form>
        )}

        {/* Calm, Uncluttered Pure Memo Cards with 120fps GPU Swipe-to-Delete */}
        <div
          className="list-scroll"
          onScroll={() => {
            if (openSwipeId) setOpenSwipeId(null);
          }}
        >
          {notes.length === 0 ? (
            !searchQuery && !isTrash && section !== 'folded' ? (
              hasCreatedNote ? null : (
                <div
                  className="ios-view-enter"
                  style={{
                    textAlign: 'center',
                    padding: '56px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 16,
                  }}
                >
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 19,
                      background: 'var(--surface-content)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'var(--shadow-card)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Sparkles size={24} strokeWidth={1.7} />
                  </div>
                  <div style={{ fontSize: '1.02rem', fontWeight: 660, color: 'var(--ink-primary)' }}>
                    写下你的第一条备忘吧
                  </div>
                  <button type="button" className="btn-prominent" onClick={onCreateNote}>
                    <Plus size={18} strokeWidth={2.2} />
                    <span>新建备忘</span>
                  </button>
                </div>
              )
            ) : (
              <div
                style={{
                  textAlign: 'center',
                  padding: '56px 24px',
                  fontSize: '0.94rem',
                  fontWeight: 560,
                  color: 'var(--ink-tertiary)',
                }}
              >
                {searchQuery ? '无匹配结果' : isTrash ? '废纸篓为空' : '暂无置顶'}
              </div>
            )
          ) : (
            <div className="list-stack">
              {notes.map((note) => {
                const isSelected = note.id === selectedNoteId;
                const reminderInfo =
                  note.reminder && !note.reminder.completed
                    ? formatReminderTime(note.reminder.dueAt)
                    : null;
                const displayTitle = getNoteDisplayTitle(note);
                const excerpt = note.locked
                  ? '已开启私密锁保护'
                  : stripPreviewText(note.content);
                const showExcerpt = Boolean(excerpt && excerpt !== displayTitle);

                return (
                  <SwipeableNoteRow
                    key={note.id}
                    disabled={isTrash}
                    isOpen={openSwipeId === note.id}
                    deleteAriaLabel="删除此备忘"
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
                      } ${note.folded ? 'is-folded' : ''} ${
                        freshNoteId === note.id ? 'is-fresh-arrival' : ''
                      }`}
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

                        {reminderInfo && (
                          <span
                            className={`card-meta-pill tabular-nums ${
                              reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                            }`}
                          >
                            <GoldenBellIcon
                              size={14}
                              ringing={reminderInfo.soon || reminderInfo.overdue}
                            />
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
  }
);
