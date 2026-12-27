import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, Check, Clock, Repeat } from 'lucide-react';
import { REPEAT_LABELS, ReminderTarget, RepeatCadence } from '../types/memo';
import { GoldenBellIcon } from './icons/MeowArtwork';

interface ReminderSheetProps {
  target: ReminderTarget | null;
  snoozeMinutes: number;
  notificationsEnabled: boolean;
  onChangeSnoozeMinutes: (mins: number) => void;
  onToggleNotifications: (nextEnabled: boolean) => Promise<{ ok: boolean; message?: string }>;
  onSaveReminder: (kind: 'note' | 'todo', id: string, dueAt: number, repeat: RepeatCadence) => void;
  onSnoozeTo: (kind: 'note' | 'todo', id: string, targetTs: number, label: string) => void;
  onClearReminder: (kind: 'note' | 'todo', id: string) => void;
  onClose: () => void;
}

const CADENCES: RepeatCadence[] = ['none', 'daily', 'weekly', 'monthly'];
const SNOOZE_CHOICES = [5, 10, 15, 30, 60];

function toLocalDateInput(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalTimeInput(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const ReminderSheet: React.FC<ReminderSheetProps> = ({
  target,
  snoozeMinutes,
  notificationsEnabled,
  onChangeSnoozeMinutes,
  onToggleNotifications,
  onSaveReminder,
  onSnoozeTo,
  onClearReminder,
  onClose,
}) => {
  const defaultTs = target?.reminder?.dueAt ?? Date.now() + 30 * 60000;
  const [dateStr, setDateStr] = useState(() => toLocalDateInput(defaultTs));
  const [timeStr, setTimeStr] = useState(() => toLocalTimeInput(defaultTs));
  const [repeat, setRepeat] = useState<RepeatCadence>(target?.reminder?.repeat ?? 'none');
  const [notifyStatus, setNotifyStatus] = useState<string>('');

  useEffect(() => {
    if (!target) return;
    const base = target.reminder?.dueAt ?? Date.now() + 30 * 60000;
    setDateStr(toLocalDateInput(base));
    setTimeStr(toLocalTimeInput(base));
    setRepeat(target.reminder?.repeat ?? 'none');
    setNotifyStatus('');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  const applyPreset = (targetDate: Date) => {
    setDateStr(toLocalDateInput(targetDate.getTime()));
    setTimeStr(toLocalTimeInput(targetDate.getTime()));
  };

  const presets = [
    {
      label: '15 分钟后',
      compute: () => new Date(Date.now() + 15 * 60000),
    },
    {
      label: '1 小时后',
      compute: () => new Date(Date.now() + 60 * 60000),
    },
    {
      label: '今晚 20:00',
      compute: () => {
        const d = new Date();
        d.setHours(20, 0, 0, 0);
        if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
        return d;
      },
    },
    {
      label: '明早 09:00',
      compute: () => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        return d;
      },
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    const combined = new Date(`${dateStr}T${timeStr}:00`);
    if (Number.isNaN(combined.getTime())) return;
    onSaveReminder(target.kind, target.id, combined.getTime(), repeat);
    onClose();
  };

  return (
    <AnimatePresence>
      {target && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reminder-sheet-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              {/* Apple HIG Sheet Header: Cancel on Leading, Title Center, Prominent Save on Trailing */}
              <div className="sheet-header">
                <button type="button" className="glass-btn" onClick={onClose}>
                  取消
                </button>
                <h2
                  id="reminder-sheet-title"
                  className="sheet-title"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}
                >
                  <span style={{ color: 'var(--signal-bell)', display: 'inline-flex' }}>
                    <GoldenBellIcon size={19} ringing />
                  </span>
                  <span>设定响铃提醒</span>
                </h2>
                <button
                  type="submit"
                  className="btn-prominent"
                  style={{ minHeight: 32, padding: '6px 14px', fontSize: '0.84rem' }}
                >
                  <Check size={15} />
                  <span>保存</span>
                </button>
              </div>

              <div className="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {target.title && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--surface-content)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {target.title}
                  </div>
                )}

                {/* Quick Presets (choices over typing per entering-data.md) */}
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    快捷时间
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    {presets.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className="btn-secondary"
                        style={{ justifyContent: 'flex-start', borderRadius: 'var(--radius-md)' }}
                        onClick={() => applyPreset(p.compute())}
                      >
                        <Clock size={14} style={{ color: 'var(--signal-bell)' }} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Date & Time */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                    <span>日期</span>
                    <input
                      type="date"
                      value={dateStr}
                      onChange={(e) => setDateStr(e.target.value)}
                      required
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-strong)',
                        background: 'var(--surface-content)',
                        fontSize: '0.9rem',
                      }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
                    <span>时间</span>
                    <input
                      type="time"
                      value={timeStr}
                      onChange={(e) => setTimeStr(e.target.value)}
                      required
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-strong)',
                        background: 'var(--surface-content)',
                        fontSize: '0.9rem',
                      }}
                    />
                  </label>
                </div>

                {/* Repeat Cadence */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: 'var(--ink-secondary)',
                      marginBottom: 8,
                    }}
                  >
                    <Repeat size={14} />
                    <span>重复周期</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    {CADENCES.map((c) => {
                      const active = repeat === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setRepeat(c)}
                          aria-pressed={active}
                          style={{
                            padding: '8px 6px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.8rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {REPEAT_LABELS[c]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Snooze Duration Setting & One-Tap Snooze for Existing Reminders */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: 'var(--ink-secondary)',
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} />
                      <span>默认稍后提醒时长</span>
                    </span>
                    {target.reminder && !target.reminder.completed && (
                      <button
                        type="button"
                        className="card-meta-pill is-reminder"
                        style={{ cursor: 'pointer', fontSize: '0.76rem' }}
                        onClick={() => {
                          const base = Math.max(Date.now(), target.reminder!.dueAt);
                          onSnoozeTo(
                            target.kind,
                            target.id,
                            base + snoozeMinutes * 60000,
                            `${snoozeMinutes} 分钟后`
                          );
                          onClose();
                        }}
                      >
                        立即顺延 {snoozeMinutes} 分钟
                      </button>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                    {SNOOZE_CHOICES.map((m) => {
                      const active = snoozeMinutes === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => onChangeSnoozeMinutes(m)}
                          aria-pressed={active}
                          style={{
                            minHeight: 38,
                            padding: '6px 4px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.8rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {m === 60 ? '1小时' : `${m}分`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Permanent One-Time System Notification Toggle Switch */}
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    <strong style={{ display: 'block', color: 'var(--ink-primary)', marginBottom: 2 }}>
                      系统通知提醒
                    </strong>
                    <span>
                      {notificationsEnabled
                        ? '已永久授权生效，到点自动提醒（无需重复开启）'
                        : '开启一次即可永久生效，到点推送提醒'}
                    </span>
                    {notifyStatus && (
                      <div style={{ color: 'var(--accent)', marginTop: 4, fontWeight: 550 }}>
                        {notifyStatus}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={notificationsEnabled}
                    aria-label="系统通知提醒开关"
                    className="ios-switch"
                    onClick={async () => {
                      const res = await onToggleNotifications(!notificationsEnabled);
                      setNotifyStatus(res.message ?? '');
                    }}
                  >
                    <span className="ios-switch-thumb" aria-hidden="true" />
                  </button>
                </div>

                {target.reminder && (
                  <button
                    type="button"
                    className="btn-destructive"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => {
                      onClearReminder(target.kind, target.id);
                      onClose();
                    }}
                  >
                    <BellOff size={15} />
                    <span>移除当前提醒</span>
                  </button>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
