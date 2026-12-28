import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

export const SWIPE_PHYSICS = {
  lockPx: 6,
  horizontalRatio: 1.15,
  revealWidth: 84,
  pillGap: 8,
  snapOpenPx: 36,
  flickVelocityPxMs: 0.28,
  fullSwipeRatio: 0.56,
  fullSwipeMinPx: 172,
  springStiffness: 380,
  springDamping: 34,
} as const;

interface SwipeableProjectRowProps {
  disabled?: boolean;
  isOpen: boolean;
  deleteAriaLabel?: string;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void;
  children: React.ReactNode;
}

export const SwipeableProjectRow: React.FC<SwipeableProjectRowProps> = ({
  disabled = false,
  isOpen,
  deleteAriaLabel = '删除此项目',
  onOpenChange,
  onDelete,
  children,
}) => {
  const shellRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const iconWrapRef = useRef<HTMLSpanElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const [actionInteractive, setActionInteractive] = useState(isOpen);

  const phys = useRef({
    x: isOpen ? -SWIPE_PHYSICS.revealWidth : 0,
    vx: 0,
    rafId: 0,
    dragging: false,
    committing: false,
    armed: false,
    didDrag: false,
    isOpen,
    onOpenChange,
    onDelete,
    disabled,
  });

  phys.current.isOpen = isOpen;
  phys.current.onOpenChange = onOpenChange;
  phys.current.onDelete = onDelete;
  phys.current.disabled = disabled;

  const stopSpring = useCallback(() => {
    if (phys.current.rafId) {
      cancelAnimationFrame(phys.current.rafId);
      phys.current.rafId = 0;
    }
  }, []);

  const applyVisuals = useCallback((x: number, armed: boolean) => {
    const fg = fgRef.current;
    const pill = pillRef.current;
    const btn = btnRef.current;
    const iconWrap = iconWrapRef.current;
    const label = labelRef.current;
    if (!fg) return;

    const moving = Math.abs(x) > 0.5 || phys.current.dragging;
    fg.style.willChange = moving ? 'transform' : '';
    fg.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;

    if (pill) {
      const exposed = Math.max(0, -x);
      const pillW = Math.max(0, exposed - SWIPE_PHYSICS.pillGap);
      const progress = Math.min(1, exposed / SWIPE_PHYSICS.revealWidth);
      const rowW = shellRef.current?.offsetWidth ?? 360;
      const leftInset = Math.max(0, rowW - pillW);

      pill.style.clipPath = `inset(0 0 0 ${leftInset.toFixed(1)}px round 18px)`;
      pill.style.opacity = exposed > 2 ? `${Math.min(1, progress * 1.45).toFixed(3)}` : '0';
      pill.classList.toggle('is-armed', armed);

      if (btn) {
        const extraPull = Math.max(0, pillW - 76);
        const shiftX = -(extraPull * 0.5);
        btn.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
      }
      if (iconWrap) {
        const scale = armed ? 1.18 : 0.76 + 0.24 * progress;
        iconWrap.style.transform = `scale(${scale.toFixed(3)}) translateZ(0)`;
      }
      if (label) {
        label.textContent = armed ? '松手删除' : '删除';
        label.style.opacity = exposed > 42 ? '1' : '0';
      }
    }
  }, []);

  const animateSpringTo = useCallback(
    (targetX: number, initialVxPxPerSec: number, onComplete?: () => void) => {
      stopSpring();

      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        phys.current.x = targetX;
        phys.current.vx = 0;
        applyVisuals(targetX, false);
        onComplete?.();
        return;
      }

      let x = phys.current.x;
      let v = initialVxPxPerSec;
      let lastTs = performance.now();

      const step = (now: number) => {
        const dt = Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        const force = -SWIPE_PHYSICS.springStiffness * (x - targetX);
        const damper = -SWIPE_PHYSICS.springDamping * v;
        v += (force + damper) * dt;
        x += v * dt;

        phys.current.x = x;
        phys.current.vx = v;
        applyVisuals(x, phys.current.armed);

        if (Math.abs(x - targetX) < 0.35 && Math.abs(v) < 8) {
          phys.current.x = targetX;
          phys.current.vx = 0;
          phys.current.rafId = 0;
          applyVisuals(targetX, false);
          onComplete?.();
          return;
        }
        phys.current.rafId = requestAnimationFrame(step);
      };

      phys.current.rafId = requestAnimationFrame(step);
    },
    [applyVisuals, stopSpring]
  );

  const commitDelete = useCallback(
    (initialVxPxPerSec = -900) => {
      if (phys.current.committing) return;
      phys.current.committing = true;
      phys.current.armed = true;
      setActionInteractive(false);
      phys.current.onOpenChange(false);

      const shell = shellRef.current;
      const width = shell?.offsetWidth ?? 360;

      animateSpringTo(-width - 20, Math.min(-750, initialVxPxPerSec), () => {
        if (shell) {
          shell.style.height = `${shell.offsetHeight}px`;
          shell.style.transition = 'height 150ms cubic-bezier(0.22, 1, 0.36, 1), opacity 130ms ease';
          requestAnimationFrame(() => {
            shell.style.height = '0px';
            shell.style.opacity = '0';
          });
          window.setTimeout(() => phys.current.onDelete(), 155);
        } else {
          phys.current.onDelete();
        }
      });
    },
    [animateSpringTo]
  );

  useEffect(() => {
    if (phys.current.dragging || phys.current.committing) return;
    const target = isOpen && !disabled ? -SWIPE_PHYSICS.revealWidth : 0;
    setActionInteractive(isOpen && !disabled);
    if (Math.abs(phys.current.x - target) > 0.5) {
      animateSpringTo(target, 0);
    } else {
      applyVisuals(target, false);
    }
  }, [isOpen, disabled, animateSpringTo, applyVisuals]);

  useEffect(() => stopSpring, [stopSpring]);

  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;

    let active = false;
    let mode: 'idle' | 'pending' | 'horizontal' | 'vertical' = 'idle';
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let lastX = 0;
    let lastTs = 0;
    let smoothVxPxMs = 0;
    let fullThreshold: number = SWIPE_PHYSICS.fullSwipeMinPx;

    const mapRubberOffset = (rawOffset: number): number => {
      if (rawOffset >= 0) return 0;
      if (rawOffset >= -SWIPE_PHYSICS.revealWidth) return rawOffset;
      const extra = -(rawOffset + SWIPE_PHYSICS.revealWidth);
      const resistance = extra <= 110 ? extra * 0.82 : 110 * 0.82 + (extra - 110) * 0.45;
      return -(SWIPE_PHYSICS.revealWidth + resistance);
    };

    const startGesture = (clientX: number, clientY: number, target: EventTarget | null) => {
      if (phys.current.disabled || phys.current.committing) return false;
      if (target instanceof HTMLElement && target.closest('button, a')) return false;

      stopSpring();
      active = true;
      mode = 'pending';
      startX = clientX;
      startY = clientY;
      originX = clientX - phys.current.x;
      lastX = clientX;
      lastTs = performance.now();
      smoothVxPxMs = 0;

      const width = shellRef.current?.offsetWidth ?? 360;
      fullThreshold = Math.max(
        SWIPE_PHYSICS.fullSwipeMinPx,
        Math.round(width * SWIPE_PHYSICS.fullSwipeRatio)
      );
      return true;
    };

    const moveGesture = (clientX: number, clientY: number, preventDefault?: () => void) => {
      if (!active || mode === 'idle' || mode === 'vertical') return;

      const dx = clientX - startX;
      const dy = clientY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (mode === 'pending') {
        if (absY >= SWIPE_PHYSICS.lockPx && absY >= absX) {
          mode = 'vertical';
          active = false;
          return;
        }
        if (absX >= SWIPE_PHYSICS.lockPx && absX > absY * SWIPE_PHYSICS.horizontalRatio) {
          if (phys.current.x >= -1 && dx > 0) {
            mode = 'vertical';
            active = false;
            return;
          }
          mode = 'horizontal';
          phys.current.dragging = true;
          phys.current.didDrag = true;
          window.getSelection?.()?.removeAllRanges();
          originX = clientX - phys.current.x;
          lastX = clientX;
          lastTs = performance.now();
        } else {
          return;
        }
      }

      if (mode === 'horizontal') {
        preventDefault?.();

        const now = performance.now();
        const dt = Math.max(1, now - lastTs);
        const instVx = (clientX - lastX) / dt;
        smoothVxPxMs = smoothVxPxMs * 0.55 + instVx * 0.45;
        lastX = clientX;
        lastTs = now;

        const nextX = mapRubberOffset(clientX - originX);
        const nextArmed = -nextX >= fullThreshold;

        if (nextArmed !== phys.current.armed) {
          phys.current.armed = nextArmed;
          if (nextArmed && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate(10);
            } catch {
              // ignore
            }
          }
        }

        phys.current.x = nextX;
        applyVisuals(nextX, nextArmed);
      }
    };

    const endGesture = () => {
      if (!active) return;
      const wasHorizontal = mode === 'horizontal';
      active = false;
      mode = 'idle';

      if (!wasHorizontal) return;
      phys.current.dragging = false;

      const pauseMs = performance.now() - lastTs;
      const releaseVxPxMs = pauseMs > 75 ? 0 : smoothVxPxMs;
      const releaseVxPxSec = Math.max(-2400, Math.min(2400, releaseVxPxMs * 1000));
      const dist = -phys.current.x;

      if (dist >= fullThreshold || (dist >= fullThreshold * 0.78 && releaseVxPxMs <= -0.85)) {
        commitDelete(releaseVxPxSec);
        return;
      }

      phys.current.armed = false;

      const shouldOpen =
        releaseVxPxMs <= -SWIPE_PHYSICS.flickVelocityPxMs ||
        (releaseVxPxMs < SWIPE_PHYSICS.flickVelocityPxMs && dist >= SWIPE_PHYSICS.snapOpenPx);

      if (shouldOpen) {
        setActionInteractive(true);
        phys.current.onOpenChange(true);
        animateSpringTo(-SWIPE_PHYSICS.revealWidth, releaseVxPxSec);
      } else {
        setActionInteractive(false);
        phys.current.onOpenChange(false);
        animateSpringTo(0, releaseVxPxSec);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      startGesture(t.clientX, t.clientY, e.target);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      const t = e.touches[0];
      moveGesture(t.clientX, t.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const onTouchEnd = () => endGesture();

    fg.addEventListener('touchstart', onTouchStart, { passive: true });
    fg.addEventListener('touchmove', onTouchMove, { passive: false });
    fg.addEventListener('touchend', onTouchEnd, { passive: true });
    fg.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      fg.removeEventListener('touchstart', onTouchStart);
      fg.removeEventListener('touchmove', onTouchMove);
      fg.removeEventListener('touchend', onTouchEnd);
      fg.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [animateSpringTo, applyVisuals, commitDelete, stopSpring]);

  const handleForegroundClickCapture = (e: React.MouseEvent) => {
    if (phys.current.didDrag) {
      phys.current.didDrag = false;
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    if (phys.current.isOpen || phys.current.x < -8) {
      e.stopPropagation();
      e.preventDefault();
      setActionInteractive(false);
      onOpenChange(false);
      animateSpringTo(0, 0);
    }
  };

  return (
    <div ref={shellRef} className="swipe-row-shell" onContextMenu={(e) => e.preventDefault()}>
      {!disabled && (
        <div
          ref={pillRef}
          className="swipe-row-action-well"
          style={{
            clipPath: isOpen
              ? `inset(0 0 0 calc(100% - ${SWIPE_PHYSICS.revealWidth - SWIPE_PHYSICS.pillGap}px) round 18px)`
              : 'inset(0 0 0 100% round 18px)',
            opacity: isOpen ? 1 : 0,
            pointerEvents: actionInteractive ? 'auto' : 'none',
          }}
        >
          <button
            ref={btnRef}
            type="button"
            className="swipe-delete-btn"
            tabIndex={actionInteractive ? 0 : -1}
            aria-label={deleteAriaLabel}
            onClick={(e) => {
              e.stopPropagation();
              commitDelete(-900);
            }}
          >
            <span ref={iconWrapRef} className="swipe-delete-icon-wrap">
              <Trash2 size={20} strokeWidth={2.1} />
            </span>
            <span ref={labelRef} className="swipe-delete-label">
              删除
            </span>
          </button>
        </div>
      )}

      <div
        ref={fgRef}
        className="swipe-row-foreground"
        onClickCapture={handleForegroundClickCapture}
      >
        {children}
      </div>
    </div>
  );
};
