import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CheckCircle2, Clock, Menu, Plus, Trash2 } from 'lucide-react';
import { TodoItem } from '../types/memo';
import { formatReminderTime } from '../utils/storage';
import { parseQuickCapture } from '../utils/quickParse';
import { GoldenBellIcon } from './icons/MeowArtwork';
import { SwipeableNoteRow } from './SwipeableNoteRow';

interface TasksHubViewProps {
  todos: TodoItem[];
  defaultSnoozeMinutes: number;
  focusInputTick?: number;
  showSidebarToggle: boolean;
  onToggleSidebar: () => void;
  onAddTodo: (text: string, dueAt?: number) => void;
  onToggleTodo: (todoId: string) => void;
  onDeleteTodo: (todoId: string) => void;
  onClearCompleted: () => void;
  onSnoozeTodoTo: (todoId: string, targetTs: number, label: string) => void;
  onOpenTodoReminder: (todoId: string) => void;
}

export const TasksHubView: React.FC<TasksHubViewProps> = React.memo(
  ({
    todos,
    defaultSnoozeMinutes,
    focusInputTick = 0,
    showSidebarToggle,
    onToggleSidebar,
    onAddTodo,
    onToggleTodo,
    onDeleteTodo,
    onClearCompleted,
    onSnoozeTodoTo,
    onOpenTodoReminder,
  }) => {
    const [draft, setDraft] = useState('');
    const [showCompleted, setShowCompleted] = useState(false);
    const [snoozeOpenId, setSnoozeOpenId] = useState<string | null>(null);
    const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
      if (focusInputTick > 0) {
        inputRef.current?.focus();
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, [focusInputTick]);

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

    const { openTodos, doneTodos } = useMemo(() => {
      const open: TodoItem[] = [];
      const done: TodoItem[] = [];
      for (const t of todos) {
        if (t.done) done.push(t);
        else open.push(t);
      }
      open.sort((a, b) => {
        const aDue = a.reminder && !a.reminder.completed ? a.reminder.dueAt : Infinity;
        const bDue = b.reminder && !b.reminder.completed ? b.reminder.dueAt : Infinity;
        if (aDue !== bDue) return aDue - bDue;
        return b.updatedAt - a.updatedAt;
      });
      done.sort((a, b) => b.updatedAt - a.updatedAt);
      return { openTodos: open, doneTodos: done };
    }, [todos]);

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!draft.trim()) return;
      onAddTodo(parsed.cleanText || draft.trim(), parsed.dueAt);
      setDraft('');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    };

    return (
      <main
        id="main-editor"
        className="hub-workspace ios-view-enter"
        aria-label="待办"
        onScroll={() => {
          if (openSwipeId) setOpenSwipeId(null);
        }}
      >
        <div className="hub-container">
          {/* Minimal Apple Header */}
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
                  {openTodos.length}
                </span>
              </div>
            </div>

            {doneTodos.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.84rem' }}
                onClick={() => setShowCompleted((v) => !v)}
              >
                {showCompleted ? '隐藏已完成' : `已完成 (${doneTodos.length})`}
              </button>
            )}
          </div>

          {/* Standalone Quick Add Todo Bar */}
          <form className="hub-card" onSubmit={handleSubmit} style={{ padding: '14px 18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="添加待办…"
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
                <span
                  className="card-meta-pill is-reminder"
                  style={{ padding: '4px 12px', fontSize: '0.84rem', gap: 6 }}
                >
                  <GoldenBellIcon size={17} filled />
                  <span>响铃提醒：{parsed.timeLabel}</span>
                </span>
              </div>
            )}
          </form>

          {/* Independent Todo List (100% separate from Memos, 120fps swipe-to-delete, zero layout jank) */}
          <section className="hub-card" aria-label="待办列表">
            {openTodos.length === 0 ? (
              <div
                style={{
                  padding: '36px 16px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={26} strokeWidth={1.6} style={{ color: 'var(--ink-tertiary)' }} />
                <div style={{ fontSize: '0.94rem', fontWeight: 560, color: 'var(--ink-tertiary)' }}>
                  暂无待办
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {openTodos.map((todo) => {
                  const activeReminder =
                    todo.reminder && !todo.reminder.completed ? todo.reminder : undefined;
                  const reminderInfo = activeReminder
                    ? formatReminderTime(activeReminder.dueAt)
                    : null;

                  return (
                    <SwipeableNoteRow
                      key={todo.id}
                      isOpen={openSwipeId === todo.id}
                      deleteAriaLabel="删除此待办"
                      onOpenChange={(open) => setOpenSwipeId(open ? todo.id : null)}
                      onDelete={() => {
                        setOpenSwipeId(null);
                        onDeleteTodo(todo.id);
                      }}
                      onTap={() => {
                        if (snoozeOpenId === todo.id) setSnoozeOpenId(null);
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          padding: '11px 12px',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--surface-elevated)',
                          contain: 'layout style',
                        }}
                      >
                        {/* Refined Enlarged Rose-Bronze Hairline Ringing Bell + Snooze Above Todo */}
                        {reminderInfo && activeReminder && (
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
                              onClick={() => onOpenTodoReminder(todo.id)}
                              className={`card-meta-pill tabular-nums ${
                                reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                              }`}
                              style={{
                                cursor: 'pointer',
                                padding: '4px 12px',
                                minHeight: 32,
                                fontSize: '0.84rem',
                                gap: 6,
                              }}
                              title="调整提醒时间"
                            >
                              <GoldenBellIcon
                                size={18}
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
                                setSnoozeOpenId((cur) => (cur === todo.id ? null : todo.id))
                              }
                              aria-expanded={snoozeOpenId === todo.id}
                              className="card-meta-pill"
                              style={{
                                border: '1px solid var(--border-subtle)',
                                background: 'transparent',
                                cursor: 'pointer',
                                padding: '4px 11px',
                                minHeight: 32,
                                fontSize: '0.82rem',
                                gap: 5,
                                color: 'var(--ink-secondary)',
                              }}
                            >
                              <Clock size={14} />
                              <span>稍后提醒</span>
                            </button>

                            <AnimatePresence>
                              {snoozeOpenId === todo.id && (
                                <motion.div
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: 4 }}
                                  transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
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
                                  {buildSnoozeOptions(activeReminder.dueAt).map((opt) => (
                                    <button
                                      key={opt.label}
                                      type="button"
                                      role="menuitem"
                                      className="quick-mode-chip"
                                      style={{ minHeight: 34, padding: '4px 11px', fontSize: '0.8rem' }}
                                      onClick={() => {
                                        onSnoozeTodoTo(todo.id, opt.targetTs, opt.label);
                                        setSnoozeOpenId(null);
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
                            aria-label={`标记完成：${todo.text}`}
                            onClick={() => onToggleTodo(todo.id)}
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
                            {todo.text}
                          </span>

                          <button
                            type="button"
                            className="glass-btn"
                            style={{
                              minWidth: 44,
                              minHeight: 44,
                              padding: 0,
                              borderRadius: 13,
                              background: activeReminder
                                ? 'var(--signal-bell-soft)'
                                : 'var(--surface-secondary)',
                              border: activeReminder
                                ? '1px solid var(--signal-bell-border)'
                                : '1px solid var(--border-subtle)',
                              color: activeReminder ? 'var(--signal-bell)' : 'var(--ink-secondary)',
                            }}
                            onClick={() => onOpenTodoReminder(todo.id)}
                            title={activeReminder ? '调整提醒' : '设定提醒'}
                            aria-label={activeReminder ? '调整提醒' : '设定提醒'}
                          >
                            <GoldenBellIcon
                              size={22}
                              filled={Boolean(activeReminder)}
                              ringing={Boolean(reminderInfo && (reminderInfo.soon || reminderInfo.overdue))}
                            />
                          </button>
                        </div>
                      </div>
                    </SwipeableNoteRow>
                  );
                })}
              </div>
            )}

            {/* Collapsible Completed Todos */}
            {showCompleted && doneTodos.length > 0 && (
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 34, padding: '4px 12px', fontSize: '0.8rem' }}
                    onClick={onClearCompleted}
                  >
                    <Trash2 size={13} />
                    <span>清空已完成</span>
                  </button>
                </div>
                {doneTodos.map((todo) => (
                  <div key={todo.id} className="checklist-item-row">
                    <button
                      type="button"
                      className="check-box-btn is-done"
                      role="checkbox"
                      aria-checked={true}
                      aria-label={`取消完成：${todo.text}`}
                      onClick={() => onToggleTodo(todo.id)}
                    >
                      <Check size={15} color="#fff" strokeWidth={2.6} />
                    </button>
                    <span
                      style={{
                        flex: 1,
                        fontSize: '0.95rem',
                        color: 'var(--ink-tertiary)',
                        textDecoration: 'line-through',
                        wordBreak: 'break-word',
                      }}
                    >
                      {todo.text}
                    </span>
                    <button
                      type="button"
                      className="glass-btn"
                      style={{ minWidth: 34, minHeight: 34, padding: 4, color: 'var(--ink-tertiary)' }}
                      onClick={() => onDeleteTodo(todo.id)}
                      aria-label="删除已完成待办"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }
);
