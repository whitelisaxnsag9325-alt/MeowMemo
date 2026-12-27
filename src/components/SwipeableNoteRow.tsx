import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

/* ==========================================================================
   Apple HIG Calibrated Swipe-to-Delete Row (gestures.md & lists-and-tables.md)
   - Dead zone: 10px horizontal & |dx| > |dy| * 1.35 (never fights vertical scroll)
   - Standard trailing destructive reveal width: 84px (>= 44pt target floor)
   - Snap-open threshold: 40px (~48%) or flick velocity <= -0.35 px/ms
   - Full-swipe commit threshold: max(175px, 56% of row width) with progressive
     visual cue ("删除" -> "松手删除") + gentle haptic tick when available
   - Only ONE row open at a time (controlled via isOpen / onOpenChange)
   ========================================================================== */

export const SWIPE_METRICS = {
  lockThresholdPx: 10,
  horizontalRatio: 1.35,
  revealWidthPx: 84,
  snapOpenPx: 40,
  flickVelocityPxMs: 0.35,
  fullSwipeRatio: 0.56,
  fullSwipeMinPx: 175,
  rubberBandFactor: 0.65,
} as const;

interface SwipeableNoteRowProps {
  disabled?: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  onTap: () => void;
  children: React.ReactNode;
}

export const SwipeableNoteRow: React.FC<SwipeableNoteRowProps> = ({
  disabled = false,
  isOpen,
  onOpenChange,
  onDelete,
  onTap,
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [offsetX, setOffsetX] = useState<number>(isOpen ? -SWIPE_METRICS.revealWidthPx : 0);
  const [isDragging, setIsDragging] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [fullArmed, setFullArmed] = useState(false);

  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    startOffset: number;
    startTime: number;
    lastX: number;
    lastTime: number;
    mode: 'idle' | 'pending' | 'horizontal' | 'vertical';
    didMove: boolean;
    fullThreshold: number;
    armedHapticFired: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startOffset: 0,
    startTime: 0,
    lastX: 0,
    lastTime: 0,
    mode: 'idle',
    didMove: false,
    fullThreshold: SWIPE_METRICS.fullSwipeMinPx,
    armedHapticFired: false,
  });

  // Sync external controlled open state (ensures only 1 row stays open at a time)
  useEffect(() => {
    if (!isDragging && !isCommitting) {
      setOffsetX(isOpen ? -SWIPE_METRICS.revealWidthPx : 0);
      setFullArmed(false);
    }
  }, [isOpen, isDragging, isCommitting]);

  const commitDelete = () => {
    if (isCommitting) return;
    setIsCommitting(true);
    const width = containerRef.current?.offsetWidth ?? 360;
    setOffsetX(-width - 16);
    onOpenChange(false);
    window.setTimeout(() => {
      onDelete();
    }, 170);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || isCommitting) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Don't hijack clicks on nested buttons like the folded-ear corner toggle
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    const width = containerRef.current?.offsetWidth ?? 360;
    const now = performance.now();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffset: isOpen ? -SWIPE_METRICS.revealWidthPx : 0,
      startTime: now,
      lastX: e.clientX,
      lastTime: now,
      mode: 'pending',
      didMove: false,
      fullThreshold: Math.max(
        SWIPE_METRICS.fullSwipeMinPx,
        Math.round(width * SWIPE_METRICS.fullSwipeRatio)
      ),
      armedHapticFired: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId || state.mode === 'idle' || state.mode === 'vertical') {
      return;
    }

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (state.mode === 'pending') {
      if (absY > SWIPE_METRICS.lockThresholdPx && absY >= absX) {
        state.mode = 'vertical';
        return;
      }
      if (absX >= SWIPE_METRICS.lockThresholdPx && absX > absY * SWIPE_METRICS.horizontalRatio) {
        // Ignore rightward drag when row is already closed (preserves iOS edge-swipe back)
        if (!isOpen && dx > 0) {
          state.mode = 'vertical';
          return;
        }
        state.mode = 'horizontal';
        state.didMove = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore capture failure
        }
      } else {
        return;
      }
    }

    if (state.mode === 'horizontal') {
      const rawOffset = state.startOffset + dx;
      // Clamp rightward at 0px; apply natural Apple rubber-band past reveal width
      let nextOffset: number;
      if (rawOffset >= 0) {
        nextOffset = 0;
      } else if (rawOffset >= -SWIPE_METRICS.revealWidthPx) {
        nextOffset = rawOffset;
      } else {
        const extra = rawOffset + SWIPE_METRICS.revealWidthPx;
        nextOffset = -SWIPE_METRICS.revealWidthPx + extra * SWIPE_METRICS.rubberBandFactor;
      }

      const armed = -nextOffset >= state.fullThreshold;
      if (armed !== state.armedHapticFired) {
        state.armedHapticFired = armed;
        setFullArmed(armed);
        if (armed && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(12);
          } catch {
            // ignore
          }
        }
      }

      state.lastX = e.clientX;
      state.lastTime = performance.now();
      setOffsetX(nextOffset);
    }
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;

    const wasHorizontal = state.mode === 'horizontal';
    state.pointerId = null;
    state.mode = 'idle';

    if (!wasHorizontal) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    setIsDragging(false);

    const elapsed = Math.max(16, performance.now() - state.startTime);
    const velocity = (e.clientX - state.startX) / elapsed; // negative = leftward flick
    const dist = -offsetX;

    if (dist >= state.fullThreshold) {
      commitDelete();
      return;
    }

    if (dist >= SWIPE_METRICS.snapOpenPx || velocity <= -SWIPE_METRICS.flickVelocityPxMs) {
      setOffsetX(-SWIPE_METRICS.revealWidthPx);
      setFullArmed(false);
      onOpenChange(true);
    } else {
      setOffsetX(0);
      setFullArmed(false);
      onOpenChange(false);
    }
  };

  const handleForegroundClick = (e: React.MouseEvent) => {
    if (dragRef.current.didMove) {
      dragRef.current.didMove = false;
      e.stopPropagation();
      return;
    }
    if (isOpen) {
      e.stopPropagation();
      onOpenChange(false);
      return;
    }
    onTap();
  };

  const revealedWidth = Math.max(0, -offsetX);

  return (
    <div ref={containerRef} className="swipe-row-shell">
      {/* Trailing Apple Destructive Action Well */}
      {!disabled && (
        <div
          className={`swipe-row-action-well ${fullArmed ? 'is-armed' : ''}`}
          aria-hidden={revealedWidth < 8}
          style={{
            width: Math.max(SWIPE_METRICS.revealWidthPx, revealedWidth + 14),
            opacity: revealedWidth > 4 ? 1 : 0,
            pointerEvents: isOpen ? 'auto' : 'none',
          }}
        >
          <button
            type="button"
            className="swipe-delete-btn"
            tabIndex={isOpen ? 0 : -1}
            aria-label="删除此备忘"
            onClick={(e) => {
              e.stopPropagation();
              commitDelete();
            }}
          >
            <Trash2
              size={20}
              strokeWidth={2}
              style={{
                transform: fullArmed ? 'scale(1.16)' : 'scale(1)',
                transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            <span>{fullArmed ? '松手删除' : '删除'}</span>
          </button>
        </div>
      )}

      {/* Draggable Foreground Card Layer */}
      <div
        className={`swipe-row-foreground ${isDragging ? 'is-dragging' : ''}`}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onClick={handleForegroundClick}
      >
        {children}
      </div>
    </div>
  );
};
