import { motion, useDragControls, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  label: string;
  children: ReactNode;
  onClose: () => void;
}

// Limit direct manipulation to the handle. The form keeps native scrolling and text selection.
export function SheetSurface({label, children, onClose}: Props) {
  const controls = useDragControls();
  const reduced = useReducedMotion();
  const compact = window.matchMedia('(max-width: 767px)').matches;
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const origin = document.activeElement;
    const node = sheet.current;
    if (!node?.contains(document.activeElement)) node?.focus({preventScroll:true});
    return () => { if (origin instanceof HTMLElement && origin.isConnected) origin.focus({preventScroll:true}); };
  }, []);

  return (
    <motion.div ref={sheet} role="dialog" aria-modal="true" aria-labelledby={label}
      tabIndex={-1} className="sheet-modal is-wide liquid-glass-heavy"
      initial={reduced ? { opacity:0 } : compact ? { y:'100%' } : { y:16, scale:.975, opacity:0 }}
      animate={{ opacity:1, scale:1, y:compact ? '0%' : 0 }}
      exit={reduced ? { opacity:0 } : compact ? {y:'100%'} : {y:12,scale:.98,opacity:0}}
      transition={reduced ? {duration:.1} : { type:'spring', stiffness:435, damping:39, mass:1, opacity:{duration:.14} }}
      drag={compact ? 'y' : false} dragListener={false} dragControls={controls}
      dragConstraints={{top:0,bottom:0}} dragElastic={{top:0.03,bottom:.92}} dragMomentum={false}
      onDragEnd={(_,info) => {
        if (info.offset.y > 108 || (info.offset.y > 28 && info.velocity.y > 550)) onClose();
      }}
      onKeyDown={event => {
        if (event.key !== 'Tab') return;
        const targets = Array.from(sheet.current!.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],summary,select:not(:disabled)'
        )).filter(el => el.tabIndex >= 0 && el.getClientRects().length);
        const first = targets[0], last = targets[targets.length-1];
        if (event.shiftKey && [first,sheet.current].includes(document.activeElement as HTMLElement)) {
          event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first?.focus();
        }
      }}
      onClick={event => event.stopPropagation()}>
      <div className="sheet-handle" aria-hidden="true" onPointerDown={e => controls.start(e)}>
        <div className="sheet-grabber" />
      </div>
      {children}
    </motion.div>
  );
}
