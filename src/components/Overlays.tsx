import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Clock, RotateCcw, Trash2, X } from 'lucide-react';
import { ReminderTarget } from '../types/memo';
import { GoldenBellIcon } from './icons/MeowArtwork';

/* --------------------------------------------------------------------------
   1. Live Due-Reminder Liquid Glass Notification Banner (Notes & Todos)
   -------------------------------------------------------------------------- */
export const DueReminderBanner: React.FC<{
  target: ReminderTarget | null;
  defaultSnoozeMinutes: number;
  onOpenTarget: (target: ReminderTarget) => void;
  onSnoozeTo: (kind: 'note' | 'todo', id: string, targetTs: number, label: string) => void;
  onComplete: (kind: 'note' | 'todo', id: string) => void;
  onDismiss: () => void;
}> = ({ target, defaultSnoozeMinutes, onOpenTarget, onSnoozeTo, onComplete, onDismiss }) => {
  return (
    <div className="reminder-banner-wrap" aria-live="assertive">
      <AnimatePresence>
        {target && (
          <motion.div
            key={`${target.kind}-${target.id}`}
            initial={{ opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
            className="reminder-banner liquid-glass-heavy"
            role="alert"
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: 'var(--signal-bell-soft)',
                    color: 'var(--signal-bell)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <GoldenBellIcon size={21} ringing />
                </span>
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--signal-bell)' }}>
                    MeowMemo 提醒时间到
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTarget(target)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      textAlign: 'left',
                      fontSize: '0.94rem',
                      fontWeight: 650,
                      color: 'var(--ink-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    {target.title}
                  </button>
                </div>
              </div>
              <button type="button" className="glass-btn" onClick={onDismiss} aria-label="稍后查看">
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 36, padding: '5px 12px', fontSize: '0.82rem' }}
                onClick={() =>
                  onSnoozeTo(
                    target.kind,
                    target.id,
                    Date.now() + defaultSnoozeMinutes * 60000,
                    `${defaultSnoozeMinutes} 分钟后`
                  )
                }
              >
                <Clock size={14} />
                <span>稍后 {defaultSnoozeMinutes} 分钟</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 36, padding: '5px 12px', fontSize: '0.82rem' }}
                onClick={() => onSnoozeTo(target.kind, target.id, Date.now() + 60 * 60000, '1 小时后')}
              >
                <span>1 小时后</span>
              </button>
              <button
                type="button"
                className="btn-prominent"
                style={{ minHeight: 36, padding: '5px 14px', fontSize: '0.82rem' }}
                onClick={() => onComplete(target.kind, target.id)}
              >
                <Check size={14} />
                <span>完成</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* --------------------------------------------------------------------------
   2. Forgiving Undo Pill Toast (undo-and-redo.md & feedback.md)
   -------------------------------------------------------------------------- */
export const UndoToast: React.FC<{
  message: string | null;
  canUndo: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}> = ({ message, canUndo, onUndo, onDismiss }) => {
  return (
    <div className="toast-container" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="undo-toast liquid-glass-heavy"
          >
            <span>{message}</span>
            {canUndo && (
              <button
                type="button"
                onClick={onUndo}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  border: 'none',
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  padding: '4px 11px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.82rem',
                  fontWeight: 650,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                <span>撤销</span>
              </button>
            )}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="关闭提示"
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--ink-tertiary)',
                cursor: 'pointer',
                padding: 2,
                display: 'inline-flex',
              }}
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* --------------------------------------------------------------------------
   3. Explicit Destructive Confirmation Alert (ONLY for irreversible deletion)
   Per buttons.md › Role: NEVER style the destructive button as primary!
   -------------------------------------------------------------------------- */
export const DestructiveConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel, onConfirm, onCancel }) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={onCancel}
        >
          <motion.div
            className="sheet-modal liquid-glass-heavy"
            style={{ maxWidth: 380, padding: 22 }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-alert-title"
            aria-describedby="confirm-alert-desc"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-alert-title" style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>
              {title}
            </h2>
            <p id="confirm-alert-desc" style={{ margin: '0 0 20px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              {description}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn-secondary" onClick={onCancel} autoFocus>
                取消
              </button>
              <button type="button" className="btn-destructive" onClick={onConfirm}>
                <Trash2 size={14} />
                <span>{confirmLabel}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
