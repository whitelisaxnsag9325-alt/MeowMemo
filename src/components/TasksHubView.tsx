import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, CheckCircle2, Clock, Menu, Plus } from 'lucide-react';
import { Note, ReminderConfig } from '../types/memo';
import { formatReminderTime, getNoteDisplayTitle } from '../utils/storage';
import { parseQuickCapture } from '../utils/quickParse';
import { GoldenBellIcon } from './icons/MeowArtwork';

interface TasksHubViewProps {
  notes: Note[];
  defaultSnoozeMinutes: number;
  showSidebarToggle: boolean;
  onToggleSidebar: () => void;
  onToggleCheckItem: (noteId: string, itemId: string) => void;
  onCompleteReminder: (noteId: string) => void;
  onSnoozeTo: (noteId: string, targetTs: number, label: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenReminderSheet: (noteId: string) => void;
  onQuickAddTask: (text: string, dueAt?: number) => void;
}

interface UnifiedTodoRow {
  key: string;
  kind: 'checklist' | 'reminder-only';
  noteId: string;
  itemId?: string;
  text: string;
  done: boolean;
  sourceTitle?: string;
  reminder?: ReminderConfig;
  sortDue: number;
  sortUpdated: number;
}

export const TasksHubView: React.FC<TasksHubViewProps> = ({
  notes,
  defaultSnoozeMinutes,
  showSidebarToggle,
  onToggleSidebar,
  onToggleCheckItem,
  onCompleteReminder,
  onSnoozeTo,
  onOpenNote,
  onOpenReminderSheet,
  onQuickAddTask,
}) => {
  const [draft, setDraft] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [snoozeOpenKey, setSnoozeOpenKey] = useState<string | null>(null);

  const buildSnoozeOptions = (baseTs: number) => {
    const start = Math.max(Date.now(), baseTs);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);

    const minsList = Array.from(new Set([defaultSnoozeMinutes, 10, 30, 60])).slice(0, 3);
    return [
      ...minsList.map((m) => ({
        label: `${m} 分钟后`,
        targetTs: start + m * 60000,
      })),
      { label: '明早 09:00', targetTs: tomorrow.getTime() },
    ];
  };

  const parsed = useMemo(() => parseQuickCapture(draft), [draft]);
  const activeNotes = useMemo(() => notes.filter((n) => !n.trashedAt && !n.locked), [notes]);

  // Deduplicated single unified list:
  // - Notes with checklist items contribute their checklist items (carrying the parent's active reminder badge — never duplicated!)
  // - Notes with an active/completed reminder but NO checklist items appear once as a checkable todo row
  const { openRows, doneRows } = useMemo(() => {
    const open: UnifiedTodoRow[] = [];
    const done: UnifiedTodoRow[] = [];

    for (const note of activeNotes) {
      const displayTitle = getNoteDisplayTitle(note);
      const activeReminder =
        note.reminder && !note.reminder.completed ? note.reminder : undefined;

      if (note.checklist.length > 0) {
        let attachedReminderToFirstOpen = false;
        for (const item of note.checklist) {
          const carryReminder =
            !item.done && activeReminder && !attachedReminderToFirstOpen
              ? activeReminder
              : undefined;
          if (carryReminder) attachedReminderToFirstOpen = true;

          const row: UnifiedTodoRow = {
            key: `chk-${note.id}-${item.id}`,
            kind: 'checklist',
            noteId: note.id,
            itemId: item.id,
            text: item.text,
            done: item.done,
            sourceTitle: displayTitle && displayTitle !== item.text ? displayTitle : undefined,
            reminder: carryReminder,
            sortDue: carryReminder ? carryReminder.dueAt : Infinity,
            sortUpdated: note.updatedAt,
          };
          if (item.done) done.push(row);
          else open.push(row);
        }
      } else if (note.reminder) {
        const isDone = Boolean(note.reminder.completed);
        const row: UnifiedTodoRow = {
          key: `rem-${note.id}`,
          kind: 'reminder-only',
          noteId: note.id,
          text: displayTitle || '备忘提醒',
          done: isDone,
          reminder: isDone ? undefined : note.reminder,
          sortDue: isDone ? Infinity : note.reminder.dueAt,
          sortUpdated: note.updatedAt,
        };
        if (isDone) done.push(row);
        else open.push(row);
      }
    }

    open.sort((a, b) => {
      if (a.sortDue !== b.sortDue) return a.sortDue - b.sortDue;
      return b.sortUpdated - a.sortUpdated;
    });
    done.sort((a, b) => b.sortUpdated - a.sortUpdated);

    return { openRows: open, doneRows: done };
  }, [activeNotes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onQuickAddTask(parsed.cleanText || draft.trim(), parsed.dueAt);
    setDraft('');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleRowToggle = (row: UnifiedTodoRow) => {
    if (row.kind === 'checklist' && row.itemId) {
      onToggleCheckItem(row.noteId, row.itemId);
    } else if (row.kind === 'reminder-only' && !row.done) {
      onCompleteReminder(row.noteId);
    }
  };

  return (
    <main id="main-editor" className="hub-workspace" aria-label="待办">
      <div className="hub-container">
        {/* Minimal, Clean Apple Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {showSidebarToggle && (
              <button
                type="button"
                className="glass-btn liquid-glass-pill"
                onClick={onToggleSidebar}
                aria-label="打开或收起侧边栏"
              >
                <Menu size={20} />
              </button>
            )}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.5rem, 2.5vw, 1.95rem)',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                }}
              >
                待办
              </h1>
              <span
                className="tabular-nums"
                style={{ fontSize: '0.92rem', color: 'var(--ink-tertiary)', fontWeight: 600 }}
              >
                {openRows.length}
              </span>
            </div>
          </div>

          {doneRows.length > 0 && (
            <button
              type="button"
              className="btn-secondary"
              style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
              onClick={() => setShowCompleted((v) => !v)}
            >
              {showCompleted ? '隐藏已完成' : `已完成 (${doneRows.length})`}
            </button>
          )}
        </div>

        {/* Clean Quick Add Bar */}
        <form className="hub-card" onSubmit={handleSubmit} style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="添加待办… 支持输入如「今晚8点 买牛奶」自动设提醒"
              aria-label="添加待办"
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 42,
                border: 'none',
                background: 'transparent',
                fontSize: '0.98rem',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              className="btn-prominent"
              disabled={!draft.trim()}
              style={{
                minHeight: 40,
                padding: '6px 16px',
                fontSize: '0.88rem',
                opacity: draft.trim() ? 1 : 0.45,
              }}
            >
              <Plus size={18} strokeWidth={2.3} />
              <span>添加</span>
            </button>
          </div>

          {parsed.timeLabel && (
            <div style={{ marginTop: 8 }}>
              <span className="card-meta-pill is-reminder">
                <GoldenBellIcon size={14} filled />
                <span>响铃提醒：{parsed.timeLabel}</span>
              </span>
            </div>
          )}
        </form>

        {/* Single Unified Todo List (Zero overlap between reminders & tasks) */}
        <section className="hub-card" aria-label="待办列表">
          {openRows.length === 0 ? (
            <div
              style={{
                padding: '32px 16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                color: 'var(--ink-secondary)',
              }}
            >
              <CheckCircle2 size={28} strokeWidth={1.6} style={{ color: 'var(--ink-tertiary)' }} />
              <div style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                暂无待办事项
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--ink-tertiary)' }}>
                在上方输入一条待办即可开始记录
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <AnimatePresence initial={false}>
                {openRows.map((row) => {
                  const reminderInfo = row.reminder
                    ? formatReminderTime(row.reminder.dueAt)
                    : null;

                  return (
                    <motion.div
                      key={row.key}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                      transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--surface-elevated)',
                      }}
                    >
                      {/* Refined Ringing Bell Badge + Quick Snooze Popover Above Todo */}
                      {reminderInfo && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            paddingLeft: 38,
                            position: 'relative',
                            flexWrap: 'wrap',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenReminderSheet(row.noteId)}
                            className={`card-meta-pill tabular-nums ${
                              reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                            }`}
                            style={{ cursor: 'pointer', padding: '2px 9px', fontSize: '0.78rem' }}
                            title="点击调整提醒时间"
                          >
                            <GoldenBellIcon
                              size={14}
                              filled
                              ringing={reminderInfo.soon || reminderInfo.overdue}
                            />
                            <span>
                              {reminderInfo.overdue
                                ? `已到点 · ${reminderInfo.text}`
                                : reminderInfo.text}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setSnoozeOpenKey((cur) => (cur === row.key ? null : row.key))
                            }
                            aria-expanded={snoozeOpenKey === row.key}
                            className="card-meta-pill"
                            style={{
                              border: '1px solid var(--border-subtle)',
                              background: 'transparent',
                              cursor: 'pointer',
                              padding: '2px 9px',
                              fontSize: '0.76rem',
                              color: 'var(--ink-secondary)',
                            }}
                          >
                            <Clock size={12} />
                            <span>稍后提醒</span>
                          </button>

                          <AnimatePresence>
                            {snoozeOpenKey === row.key && (
                              <motion.div
                                initial={{ opacity: 0, y: 4, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                                className="liquid-glass-heavy"
                                role="menu"
                                aria-label="选择稍后提醒时间"
                                style={{
                                  position: 'absolute',
                                  top: 'calc(100% + 6px)',
                                  left: 38,
                                  zIndex: 40,
                                  padding: 8,
                                  borderRadius: 'var(--radius-md)',
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: 6,
                                  maxWidth: 'min(320px, calc(100vw - 88px))',
                                }}
                              >
                                {buildSnoozeOptions(row.reminder!.dueAt).map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    role="menuitem"
                                    className="quick-mode-chip"
                                    style={{ minHeight: 34, padding: '4px 11px', fontSize: '0.8rem' }}
                                    onClick={() => {
                                      onSnoozeTo(row.noteId, opt.targetTs, opt.label);
                                      setSnoozeOpenKey(null);
                                    }}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button
                          type="button"
                          className="check-box-btn"
                          role="checkbox"
                          aria-checked={false}
                          aria-label={`标记完成：${row.text}`}
                          onClick={() => handleRowToggle(row)}
                        />

                        <span
                          style={{
                            flex: 1,
                            minWidth: 0,
                            fontSize: '1rem',
                            lineHeight: 1.45,
                            color: 'var(--ink-primary)',
                            wordBreak: 'break-word',
                          }}
                        >
                          {row.text}
                        </span>

                        <button
                          type="button"
                          className="glass-btn"
                          style={{
                            minWidth: 36,
                            minHeight: 36,
                            padding: '4px 10px',
                            fontSize: '0.78rem',
                            color: 'var(--ink-tertiary)',
                          }}
                          onClick={() => onOpenNote(row.noteId)}
                          title="打开原备忘"
                          aria-label="打开原备忘"
                        >
                          {row.sourceTitle && (
                            <span
                              style={{
                                maxWidth: 100,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {row.sourceTitle}
                            </span>
                          )}
                          <ArrowUpRight size={15} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}

          {/* Collapsible Completed List */}
          {showCompleted && doneRows.length > 0 && (
            <div
              style={{
                marginTop: 16,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              {doneRows.map((row) => (
                <div key={row.key} className="checklist-item-row">
                  <button
                    type="button"
                    className="check-box-btn is-done"
                    role="checkbox"
                    aria-checked={true}
                    aria-label={row.kind === 'checklist' ? `取消完成：${row.text}` : `已完成：${row.text}`}
                    disabled={row.kind === 'reminder-only'}
                    onClick={() => handleRowToggle(row)}
                  >
                    <Check size={15} color="#fff" strokeWidth={2.6} />
                  </button>
                  <span
                    style={{
                      flex: 1,
                      fontSize: '0.95rem',
                      color: 'var(--ink-tertiary)',
                      textDecoration: 'line-through',
                    }}
                  >
                    {row.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
