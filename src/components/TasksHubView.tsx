import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Menu,
  Plus,
} from 'lucide-react';
import { Note } from '../types/memo';
import { formatReminderTime } from '../utils/storage';
import { parseQuickCapture } from '../utils/quickParse';
import { GoldenBellIcon } from './icons/MeowArtwork';

interface TasksHubViewProps {
  notes: Note[];
  showSidebarToggle: boolean;
  onToggleSidebar: () => void;
  onToggleCheckItem: (noteId: string, itemId: string) => void;
  onCompleteReminder: (noteId: string) => void;
  onSnoozeReminder: (noteId: string, minutes: number) => void;
  onOpenNote: (noteId: string) => void;
  onOpenReminderSheet: (noteId: string) => void;
  onQuickAddTask: (text: string, dueAt?: number) => void;
}

export const TasksHubView: React.FC<TasksHubViewProps> = ({
  notes,
  showSidebarToggle,
  onToggleSidebar,
  onToggleCheckItem,
  onCompleteReminder,
  onSnoozeReminder,
  onOpenNote,
  onOpenReminderSheet,
  onQuickAddTask,
}) => {
  const [draft, setDraft] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);

  const parsed = useMemo(() => parseQuickCapture(draft), [draft]);

  const activeNotes = useMemo(() => notes.filter((n) => !n.trashedAt), [notes]);

  const upcomingReminders = useMemo(
    () =>
      activeNotes
        .filter((n) => n.reminder && !n.reminder.completed)
        .sort((a, b) => (a.reminder?.dueAt ?? Infinity) - (b.reminder?.dueAt ?? Infinity)),
    [activeNotes]
  );

  const allChecklistEntries = useMemo(() => {
    const open: { noteId: string; noteTitle: string; itemId: string; text: string; done: boolean }[] = [];
    const done: { noteId: string; noteTitle: string; itemId: string; text: string; done: boolean }[] = [];
    for (const note of activeNotes) {
      if (note.locked) continue;
      for (const item of note.checklist) {
        const entry = {
          noteId: note.id,
          noteTitle: note.title || '无标题备忘',
          itemId: item.id,
          text: item.text,
          done: item.done,
        };
        if (item.done) done.push(entry);
        else open.push(entry);
      }
    }
    return { open, done };
  }, [activeNotes]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onQuickAddTask(parsed.cleanText || draft.trim(), parsed.dueAt);
    setDraft('');
  };

  return (
    <main id="main-editor" className="hub-workspace" aria-label="待办与提醒中心">
      <div className="hub-container">
        {/* Top Title */}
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
          <div>
            <h1
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.5rem, 2.6vw, 2rem)',
                fontWeight: 700,
                letterSpacing: '-0.02em',
              }}
            >
              待办与提醒中心
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
              所有备忘里的未完成待办与定时铃铛集中在这里，直接勾选就能同步完成
            </p>
          </div>
        </div>

        {/* Fast Action Input Bar */}
        <form className="hub-card" onSubmit={handleSubmit} style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="快速记一条待办或提醒… 例如：「明天9点 提交报告」「30分钟后 喝水」"
              aria-label="新增待办或提醒"
              style={{
                flex: 1,
                minWidth: 220,
                minHeight: 44,
                border: 'none',
                background: 'transparent',
                fontSize: '1rem',
                outline: 'none',
              }}
            />
            <button type="submit" className="btn-prominent" disabled={!draft.trim()}>
              <Plus size={18} strokeWidth={2.3} />
              <span>添加待办</span>
            </button>
          </div>
          {parsed.timeLabel && (
            <div style={{ marginTop: 8 }}>
              <span className="card-meta-pill is-reminder">
                <GoldenBellIcon size={14} ringing />
                <span>已识别提醒时间：{parsed.timeLabel}</span>
              </span>
            </div>
          )}
        </form>

        {/* Section 1: Scheduled Golden Bell Reminders */}
        <section className="hub-card" aria-label="定时铃铛提醒">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.1rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ color: 'var(--signal-bell)', display: 'inline-flex' }}>
                <GoldenBellIcon size={20} filled />
              </span>
              <span>定时提醒</span>
              <span className="sidebar-count tabular-nums" style={{ marginLeft: 0 }}>
                {upcomingReminders.length}
              </span>
            </h2>
          </div>

          {upcomingReminders.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
              当前没有待响铃的提醒。在上方输入如「今晚8点 取快递」即可快速创建。
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <AnimatePresence initial={false}>
                {upcomingReminders.map((note) => {
                  const info = formatReminderTime(note.reminder!.dueAt);
                  return (
                    <motion.div
                      key={note.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 14,
                        flexWrap: 'wrap',
                        padding: '14px 16px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--surface-secondary)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ minWidth: 180, flex: 1 }}>
                        <button
                          type="button"
                          onClick={() => onOpenNote(note.id)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            padding: 0,
                            textAlign: 'left',
                            fontSize: '1rem',
                            fontWeight: 650,
                            color: 'var(--ink-primary)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <span>{note.title || '无标题备忘'}</span>
                          <ArrowUpRight size={15} style={{ color: 'var(--ink-tertiary)' }} />
                        </button>
                        <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => onOpenReminderSheet(note.id)}
                            className={`card-meta-pill tabular-nums ${
                              info.overdue ? 'is-overdue' : 'is-reminder'
                            }`}
                            style={{ border: 'none', cursor: 'pointer' }}
                          >
                            <GoldenBellIcon size={14} ringing={info.soon || info.overdue} />
                            <span>{info.overdue ? `已到点 · ${info.text}` : info.text}</span>
                          </button>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.86rem' }}
                          onClick={() => onSnoozeReminder(note.id, 15)}
                        >
                          <Clock size={15} />
                          <span>延后15分</span>
                        </button>
                        <button
                          type="button"
                          className="btn-prominent"
                          style={{ minHeight: 40, padding: '6px 16px', fontSize: '0.86rem' }}
                          onClick={() => onCompleteReminder(note.id)}
                        >
                          <Check size={16} />
                          <span>完成</span>
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* Section 2: Aggregated Unfinished Checklists Across All Notes */}
        <section className="hub-card" aria-label="全部待办清单">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <h2
              style={{
                margin: 0,
                fontSize: '1.1rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={20} style={{ color: 'var(--accent)' }} />
              <span>未完成待办</span>
              <span className="sidebar-count tabular-nums" style={{ marginLeft: 0 }}>
                {allChecklistEntries.open.length}
              </span>
            </h2>

            {allChecklistEntries.done.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                onClick={() => setShowCompleted((v) => !v)}
              >
                {showCompleted
                  ? '隐藏已完成'
                  : `查看已完成 (${allChecklistEntries.done.length})`}
              </button>
            )}
          </div>

          {allChecklistEntries.open.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
              太棒了，目前所有待办事项都已经清空。
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <AnimatePresence initial={false}>
                {allChecklistEntries.open.map((entry) => (
                  <motion.div
                    key={`${entry.noteId}-${entry.itemId}`}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                    className="checklist-item-row"
                  >
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      className="check-box-btn"
                      role="checkbox"
                      aria-checked={false}
                      aria-label={`标记完成：${entry.text}`}
                      onClick={() => onToggleCheckItem(entry.noteId, entry.itemId)}
                    />
                    <span style={{ flex: 1, fontSize: '1rem', color: 'var(--ink-primary)' }}>
                      {entry.text}
                    </span>
                    <button
                      type="button"
                      className="card-meta-pill"
                      style={{ border: 'none', cursor: 'pointer', flexShrink: 0 }}
                      onClick={() => onOpenNote(entry.noteId)}
                      title={`打开所在备忘：${entry.noteTitle}`}
                    >
                      <span>{entry.noteTitle.slice(0, 12)}</span>
                      <ArrowUpRight size={13} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {showCompleted && allChecklistEntries.done.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {allChecklistEntries.done.map((entry) => (
                <div key={`${entry.noteId}-${entry.itemId}`} className="checklist-item-row">
                  <button
                    type="button"
                    className="check-box-btn is-done"
                    role="checkbox"
                    aria-checked={true}
                    aria-label={`取消完成：${entry.text}`}
                    onClick={() => onToggleCheckItem(entry.noteId, entry.itemId)}
                  >
                    <Check size={15} color="#fff" strokeWidth={2.6} />
                  </button>
                  <span
                    style={{
                      flex: 1,
                      fontSize: '0.96rem',
                      color: 'var(--ink-tertiary)',
                      textDecoration: 'line-through',
                    }}
                  >
                    {entry.text}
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
