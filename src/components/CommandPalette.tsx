import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarHeart, CornerDownLeft, Plus, Search, X } from 'lucide-react';
import { Note } from '../types/memo';
import { formatRelativeDate, getNoteDisplayTitle } from '../utils/storage';
import { CatMoodStamp, GoldenBellIcon } from './icons/MeowArtwork';

interface CommandPaletteProps {
  open: boolean;
  notes: Note[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenCalendar: () => void;
}

type SearchScope = 'all' | 'folded' | 'reminders' | 'checklist';

const SCOPES: { id: SearchScope; label: string }[] = [
  { id: 'all', label: '全部备忘' },
  { id: 'folded', label: '折角收藏' },
  { id: 'reminders', label: '有提醒' },
  { id: 'checklist', label: '含待办' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  notes,
  onClose,
  onSelectNote,
  onCreateNote,
  onOpenCalendar,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setScope('all');
      setActiveIndex(0);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => !n.trashedAt)
      .filter((n) => {
        if (scope === 'folded' && !n.folded) return false;
        if (scope === 'reminders' && !(n.reminder && !n.reminder.completed)) return false;
        if (scope === 'checklist' && n.checklist.length === 0) return false;
        if (!q) return true;
        const hay = [
          n.title,
          n.locked ? '' : n.content,
          ...n.tags,
          ...n.checklist.map((c) => c.text),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => Number(b.folded) - Number(a.folded) || b.updatedAt - a.updatedAt)
      .slice(0, 12);
  }, [notes, query, scope]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          results.length > 0 ? (idx - 1 + results.length) % results.length : 0
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onSelectNote(results[activeIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIndex, onClose, onSelectNote]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          style={{ alignItems: 'flex-start', paddingTop: 'min(12vh, 96px)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal is-wide liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-label="全局快速搜索与命令"
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Input Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '16px 20px 12px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <Search size={19} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题、正文、待办事项或 #标签…"
                aria-label="全局搜索关键词"
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'transparent',
                  fontSize: '1.05rem',
                  outline: 'none',
                  color: 'var(--ink-primary)',
                }}
              />
              <button type="button" className="glass-btn" onClick={onClose} aria-label="关闭搜索">
                <X size={17} />
              </button>
            </div>

            {/* Scope Bar (searching.md › Scope bars) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
                padding: '10px 20px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SCOPES.map((sc) => {
                  const active = scope === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={`tag-filter-chip ${active ? 'is-active' : ''}`}
                      onClick={() => setScope(sc.id)}
                    >
                      {sc.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 28, padding: '4px 10px', fontSize: '0.76rem' }}
                  onClick={() => {
                    onCreateNote();
                    onClose();
                  }}
                >
                  <Plus size={13} />
                  <span>新建备忘</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 28, padding: '4px 10px', fontSize: '0.76rem' }}
                  onClick={() => {
                    onOpenCalendar();
                    onClose();
                  }}
                >
                  <CalendarHeart size={13} />
                  <span>情绪日历</span>
                </button>
              </div>
            </div>

            {/* Results List */}
            <div className="sheet-body" style={{ padding: '10px 12px 14px', maxHeight: 380 }}>
              {results.length === 0 ? (
                <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--ink-secondary)', fontSize: '0.88rem' }}>
                  没有找到与「{query || '当前筛选'}」匹配的纸页。
                </div>
              ) : (
                <div role="listbox" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {results.map((note, idx) => {
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={note.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          onSelectNote(note.id);
                          onClose();
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          width: '100%',
                          padding: '11px 14px',
                          borderRadius: 'var(--radius-md)',
                          border: selected
                            ? '1px solid color-mix(in srgb, var(--accent) 30%, transparent)'
                            : '1px solid transparent',
                          background: selected ? 'var(--glass-active)' : 'transparent',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: '0.92rem',
                              color: 'var(--ink-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {getNoteDisplayTitle(note)}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontSize: '0.76rem',
                              color: 'var(--ink-tertiary)',
                              marginTop: 2,
                            }}
                          >
                            <span className="tabular-nums">{formatRelativeDate(note.updatedAt)}</span>
                            {note.tags.slice(0, 3).map((t) => (
                              <span key={t}>#{t}</span>
                            ))}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {note.reminder && !note.reminder.completed && (
                            <span style={{ color: 'var(--signal-bell)' }}>
                              <GoldenBellIcon size={15} />
                            </span>
                          )}
                          {note.mood && <CatMoodStamp mood={note.mood} size={18} />}
                          {selected && <CornerDownLeft size={14} style={{ color: 'var(--accent)' }} />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
