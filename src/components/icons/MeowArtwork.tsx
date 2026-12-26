import React from 'react';
import { motion } from 'framer-motion';
import { MOOD_META, MoodId } from '../../types/memo';

/* --------------------------------------------------------------------------
   1. Golden Ringing Bell (echoing the golden bell in app.jpg)
   -------------------------------------------------------------------------- */
export const GoldenBellIcon: React.FC<{
  size?: number;
  ringing?: boolean;
  filled?: boolean;
  className?: string;
}> = ({ size = 18, ringing = false, filled = true, className }) => {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ originX: '50%', originY: '16%', flexShrink: 0 }}
      animate={
        ringing
          ? {
              rotate: [0, -16, 15, -11, 9, -4, 0],
            }
          : { rotate: 0 }
      }
      transition={
        ringing
          ? {
              duration: 0.9,
              repeat: Infinity,
              repeatDelay: 2.2,
              ease: 'easeInOut',
            }
          : { duration: 0.25 }
      }
    >
      {ringing && (
        <>
          <motion.path
            d="M4.2 7.4C3.3 8.9 2.9 10.6 3.1 12.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.2 }}
          />
          <motion.path
            d="M19.8 7.4C20.7 8.9 21.1 10.6 20.9 12.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            animate={{ opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.2 }}
          />
        </>
      )}
      <path
        d="M12 3.2C8.9 3.2 6.8 5.6 6.8 8.9V12.5C6.8 13.7 6.1 14.9 5.1 15.6C4.7 15.9 4.9 16.6 5.5 16.6H18.5C19.1 16.6 19.3 15.9 18.9 15.6C17.9 14.9 17.2 13.7 17.2 12.5V8.9C17.2 5.6 15.1 3.2 12 3.2Z"
        fill={filled ? 'var(--signal-bell-fill)' : 'none'}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M10.1 19.2C10.5 20.1 11.2 20.6 12 20.6C12.8 20.6 13.5 20.1 13.9 19.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {filled && (
        <path
          d="M9.4 7.5C9.7 6.4 10.5 5.6 11.5 5.3"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      )}
    </motion.svg>
  );
};

/* --------------------------------------------------------------------------
   2. Folded Cat-Ear Corner Toggle (折角收藏 — signature Miminote + paper craft)
   -------------------------------------------------------------------------- */
export const FoldedCornerToggle: React.FC<{
  folded: boolean;
  onToggle: (e: React.MouseEvent) => void;
}> = ({ folded, onToggle }) => {
  return (
    <button
      type="button"
      className="fold-corner-btn"
      onClick={onToggle}
      aria-pressed={folded}
      aria-label={folded ? '取消折角收藏' : '折角置顶收藏'}
      title={folded ? '取消折角收藏' : '折角置顶收藏'}
    >
      <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true">
        {/* Cutout desk triangle revealed behind the folded corner */}
        <motion.path
          d="M6 0 L34 0 L34 28 Z"
          fill="var(--surface-desk)"
          initial={false}
          animate={{ opacity: folded ? 1 : 0 }}
          transition={{ duration: 0.2 }}
        />
        {/* Folded triangular paper flap with subtle shadow */}
        <motion.path
          d="M6 0 L6 26 Q6 28 8 28 L34 28 Z"
          fill={folded ? 'var(--paper-fold, #EFE3D5)' : 'var(--accent-soft)'}
          stroke={folded ? 'var(--border-strong)' : 'transparent'}
          strokeWidth="0.9"
          style={{ originX: '100%', originY: '0%' }}
          initial={false}
          animate={{
            scale: folded ? 1 : 0.42,
            opacity: folded ? 1 : 0.48,
          }}
          whileHover={{ scale: folded ? 1.05 : 0.72, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
        />
        {/* Tiny gingham rose accent dot when folded so state is crystal clear */}
        {folded && (
          <motion.circle
            cx="14"
            cy="20"
            r="2.4"
            fill="var(--accent)"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          />
        )}
      </svg>
    </button>
  );
};

/* --------------------------------------------------------------------------
   3. Coil Spiral Binding Rings (echoing the cat's notepad in app.jpg)
   -------------------------------------------------------------------------- */
export const CoilBindingRings: React.FC = () => {
  const rings = [0, 1, 2, 3, 4, 5, 6];
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: -11,
        left: 'clamp(28px, 8%, 72px)',
        right: 'clamp(28px, 8%, 72px)',
        display: 'flex',
        justifyContent: 'space-between',
        pointerEvents: 'none',
        zIndex: 4,
      }}
    >
      {rings.map((idx) => (
        <svg key={idx} width="18" height="32" viewBox="0 0 18 32" fill="none">
          <circle cx="9" cy="24" r="4.5" fill="var(--surface-desk)" stroke="var(--border-strong)" strokeWidth="1" />
          <rect
            x="6.2"
            y="1"
            width="5.6"
            height="24"
            rx="2.8"
            fill="url(#coilGrad)"
            stroke="rgba(78, 54, 42, 0.25)"
            strokeWidth="0.8"
          />
          <defs>
            <linearGradient id="coilGrad" x1="6" y1="1" x2="12" y2="25" gradientUnits="userSpaceOnUse">
              <stop stopColor="#D4BEB0" />
              <stop offset="0.5" stopColor="#A98F80" />
              <stop offset="1" stopColor="#7C6458" />
            </linearGradient>
          </defs>
        </svg>
      ))}
    </div>
  );
};

/* --------------------------------------------------------------------------
   4. Rose-Gold Paperclip Ornament (echoing app.jpg)
   -------------------------------------------------------------------------- */
export const PaperclipOrnament: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M15.8 6.4L8.6 13.6C7.5 14.7 7.5 16.5 8.6 17.6C9.7 18.7 11.5 18.7 12.6 17.6L19.8 10.4C21.6 8.6 21.6 5.6 19.8 3.8C18 2 15 2 13.2 3.8L5.4 11.6C2.9 14.1 2.9 18.1 5.4 20.6C7.9 23.1 11.9 23.1 14.4 20.6L19.5 15.5"
      stroke="#C98A7A"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* --------------------------------------------------------------------------
   5. Hand-Drawn Feline Mood Stamps (6 distinct facial geometries + labels)
   -------------------------------------------------------------------------- */
export const CatMoodStamp: React.FC<{
  mood: MoodId;
  size?: number;
  showLabel?: boolean;
}> = ({ mood, size = 22, showLabel = false }) => {
  const meta = MOOD_META[mood];

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        color: 'var(--ink-secondary)',
      }}
      title={`${meta.label} · ${meta.hint}`}
    >
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
        {/* Cat head outline with subtle ears */}
        <path
          d="M5.5 11.8L4.8 5.4C4.7 4.7 5.4 4.3 6 4.7L10.3 7.7C11.4 7.3 12.7 7.1 14 7.1C15.3 7.1 16.6 7.3 17.7 7.7L22 4.7C22.6 4.3 23.3 4.7 23.2 5.4L22.5 11.8C23.4 13.1 23.9 14.7 23.9 16.4C23.9 21 19.6 24 14 24C8.4 24 4.1 21 4.1 16.4C4.1 14.7 4.6 13.1 5.5 11.8Z"
          fill="color-mix(in srgb, var(--accent) 11%, var(--surface-content))"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinejoin="round"
        />
        {/* Distinct facial expression per mood (accessible beyond color!) */}
        {mood === 'cozy' && (
          <>
            <path d="M9.2 14.8C9.8 14 10.9 14 11.5 14.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M16.5 14.8C17.1 14 18.2 14 18.8 14.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M12.2 17.8C12.8 18.7 13.6 18.6 14 17.9C14.4 18.6 15.2 18.7 15.8 17.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
        {mood === 'joy' && (
          <>
            <circle cx="10.2" cy="14.4" r="1.35" fill="currentColor" />
            <circle cx="17.8" cy="14.4" r="1.35" fill="currentColor" />
            <path d="M11.6 17.5C12.6 19.2 15.4 19.2 16.4 17.5" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}
        {mood === 'focus' && (
          <>
            <rect x="8.6" y="13.1" width="3.2" height="2.4" rx="1.1" stroke="currentColor" strokeWidth="1.4" />
            <rect x="16.2" y="13.1" width="3.2" height="2.4" rx="1.1" stroke="currentColor" strokeWidth="1.4" />
            <path d="M11.8 14.3H16.2" stroke="currentColor" strokeWidth="1.2" />
            <path d="M12.6 18.1H15.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
        {mood === 'dreamy' && (
          <>
            <circle cx="10.2" cy="14.6" r="1.4" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="17.8" cy="14.6" r="1.4" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="14" cy="18.2" r="1.1" fill="currentColor" />
          </>
        )}
        {mood === 'grateful' && (
          <>
            <path d="M9.2 14.5L10.3 15.6L11.8 13.7" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M16.2 14.5L17.3 15.6L18.8 13.7" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12.1 18C13.2 19 14.8 19 15.9 18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
        {mood === 'blue' && (
          <>
            <path d="M9 14.9L11.5 14.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M19 14.9L16.5 14.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M12.1 19C13.1 18 14.9 18 15.9 19" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
      </svg>
      {showLabel && <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>{meta.label}</span>}
    </span>
  );
};

/* --------------------------------------------------------------------------
   6. Circular Checklist Progress Ring (Things-3-inspired smooth spring ring)
   -------------------------------------------------------------------------- */
export const CheckProgressRing: React.FC<{ done: number; total: number; size?: number }> = ({
  done,
  total,
  size = 18,
}) => {
  const ratio = total > 0 ? done / total : 0;
  const r = 6.5;
  const circ = 2 * Math.PI * r;
  const isComplete = total > 0 && done === total;

  return (
    <span
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
      aria-label={`已完成 ${done} 项，共 ${total} 项`}
    >
      <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
        <circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="2"
        />
        <motion.circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          stroke={isComplete ? 'var(--signal-success)' : 'var(--accent)'}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={false}
          animate={{ strokeDashoffset: circ * (1 - ratio) }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          transform="rotate(-90 9 9)"
        />
      </svg>
      <span className="tabular-nums" style={{ fontSize: '0.74rem', fontWeight: 600 }}>
        {done}/{total}
      </span>
    </span>
  );
};
