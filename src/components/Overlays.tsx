import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Trash2, X } from 'lucide-react';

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
                  padding: '5px 12px',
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
            <h2
              id="confirm-alert-title"
              style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}
            >
              {title}
            </h2>
            <p
              id="confirm-alert-desc"
              style={{ margin: '0 0 20px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}
            >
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
