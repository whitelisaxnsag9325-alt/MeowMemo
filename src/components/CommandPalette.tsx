import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarHeart, CheckCircle2, CornerDownLeft, Plus, Search, X } from 'lucide-react';
import { Note, TodoItem } from '../types/memo';
import { formatRelativeDate, getNoteDisplayTitle } from '../utils/storage';
import { CatMoodStamp, GoldenBellIcon } from './icons/MeowArtwork';

interface CommandPaletteProps {
  open: boolean;
  notes: Note[];
  todos: TodoItem[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onOpenTodos: () => void;
  onCreateNote: () => void;
  onOpenCalendar: () => void;
}

type SearchScope = 'all' | 'notes' | 'todos' | 'folded';

const SCOPES: { id: SearchScope; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'notes', label: '备忘' },
  { id: 'todos', label: '待办' },
  { id: 'folded', label: '置顶' },
];

type PaletteItem =
  | { kind: 'note'; id: string; updatedAt: number; note: Note }
  | { kind: 'todo'; id: string; updatedAt: number; todo: TodoItem };

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  notes,
  todos,
  onClose,
  onSelectNote,
  onOpenTodos,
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

  const results = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    if (scope === 'all' || scope === 'notes' || scope === 'folded') {
      for (const n of notes) {
        if (n.trashedAt) continue;
        if (scope === 'folded' && !n.folded) continue;
        if (q) {
          const hay = [n.title, n.locked ? '' : n.content, ...n.tags].join(' ').toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ kind: 'note', id: n.id, updatedAt: n.updatedAt, note: n });
      }
    }

    if (scope === 'all' || scope === 'todos') {
      for (const t of todos) {
        if (q && !t.text.toLowerCase().includes(q)) continue;
        list.push({ kind: 'todo', id: t.id, updatedAt: t.updatedAt, todo: t });
      }
    }

    list.sort((a, b) => b.updatedAt - a.updatedAt);
    return list.slice(0, 14);
  }, [notes, todos, query, scope]);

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
        const item = results[activeIndex];
        if (item.kind === 'note') onSelectNote(item.id);
        else onOpenTodos();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIndex, onClose, onSelectNote, onOpenTodos]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          style={{ alignItems: 'flex-start', paddingTop: 'min(12vh, 96px)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal is-wide liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-label="全局快速搜索"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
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
                placeholder="搜索备忘、待办或 #标签…"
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
                  <span>手帐日历</span>
                </button>
              </div>
            </div>

            <div className="sheet-body" style={{ padding: '10px 12px 14px', maxHeight: 380 }}>
              {results.length === 0 ? (
                <div
                  style={{
                    padding: '36px 16px',
                    textAlign: 'center',
                    color: 'var(--ink-tertiary)',
                    fontSize: '0.88rem',
                  }}
                >
                  无匹配结果
                </div>
              ) : (
                <div role="listbox" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {results.map((item, idx) => {
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          if (item.kind === 'note') onSelectNote(item.id);
                          else onOpenTodos();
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
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            {item.kind === 'todo' && (
                              <CheckCircle2
                                size={14}
                                style={{
                                  color: item.todo.done ? 'var(--signal-success)' : 'var(--accent)',
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <span>
                              {item.kind === 'note'
                                ? getNoteDisplayTitle(item.note)
                                : item.todo.text}
                            </span>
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
                            <span>{item.kind === 'todo' ? '待办' : '备忘'}</span>
                            <span className="tabular-nums">
                              {formatRelativeDate(item.updatedAt)}
                            </span>
                            {item.kind === 'note' &&
                              item.note.tags.slice(0, 3).map((t) => <span key={t}>#{t}</span>)}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {((item.kind === 'note' &&
                            item.note.reminder &&
                            !item.note.reminder.completed) ||
                            (item.kind === 'todo' &&
                              item.todo.reminder &&
                              !item.todo.reminder.completed)) && (
                            <span style={{ color: 'var(--signal-bell)' }}>
                              <GoldenBellIcon size={15} />
                            </span>
                          )}
                          {item.kind === 'note' && item.note.mood && (
                            <CatMoodStamp mood={item.note.mood} size={18} />
                          )}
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
