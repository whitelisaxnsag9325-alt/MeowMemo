import React, {useLayoutEffect, useRef, useState} from 'react';
import {motion, useReducedMotion, useSpring, useTransform} from 'framer-motion';
import { FolderKanban, LayoutGrid, Plus, Star } from 'lucide-react';
import { NavView } from '../types/project';

interface MobileTabBarProps {
  activeView: NavView;
  starredCount: number;
  onSelectView: (view: NavView) => void;
  onAddProject: () => void;
}

const TAB_IDS: NavView[] = ['all', 'platforms', 'starred'];

export const MobileTabBar: React.FC<MobileTabBarProps> = React.memo(
  ({ activeView, starredCount, onSelectView, onAddProject }) => {
    const tabs: { id: NavView; label: string; icon: React.ReactNode; badge?: number }[] = [
      { id: 'all', label: '项目', icon: <FolderKanban size={21} strokeWidth={1.9} /> },
      { id: 'platforms', label: '平台', icon: <LayoutGrid size={21} strokeWidth={1.9} /> },
      {
        id: 'starred',
        label: '常用',
        icon: <Star size={21} strokeWidth={1.9} />,
        badge: starredCount > 0 ? starredCount : undefined,
      },
    ];

    const activeIdx = TAB_IDS.indexOf(activeView);

    const reduce = useReducedMotion();
    const rail = useRef<HTMLElement>(null);
    const start = useRef<{x:number; id:number; moved:boolean} | null>(null);
    const cancelClick = useRef(false);
    const composeTap = useRef<number | undefined>(undefined);
    useLayoutEffect(() => () => window.clearTimeout(composeTap.current), []);
    const [preview, setPreview] = useState<number | null>(null);
    const position = useSpring(activeIdx, {stiffness:540, damping:38, mass:.85});
    const x = useTransform(position, n => String(n*100)+'%');
    const settle = (index: number) => reduce ? position.jump(index) : position.set(index);
    useLayoutEffect(() => {
      if (reduce) position.jump(activeIdx);
      else position.set(activeIdx);
    }, [position,activeIdx,reduce]);

    const fraction = (clientX:number) => {
      const box = rail.current!.getBoundingClientRect();
      return Math.max(0, Math.min(2, (clientX-box.left-5)*3/(box.width-10)-.5));
    };

    return (
      <div className="mobile-tabbar-wrap">
        <nav className="mobile-tabbar liquid-glass" aria-label="底部导航栏" ref={rail}
          onPointerDown={e=>{
            if (!e.isPrimary || e.button!==0) return;
            cancelClick.current=false;
            start.current={x:e.clientX,id:e.pointerId,moved:false};
          }}
          onPointerMove={e=>{
            const drag=start.current;
            if (!drag || drag.id!==e.pointerId) return;
            if (!drag.moved && Math.abs(e.clientX-drag.x)<7) return;
            if (!drag.moved) e.currentTarget.setPointerCapture(e.pointerId);
            drag.moved=true;
            const n=fraction(e.clientX);
            position.jump(n);
            setPreview(Math.round(n));
          }}
          onPointerUp={e=>{
            if (start.current?.id!==e.pointerId) return;
            if (start.current.moved) {
              cancelClick.current=true;
              const target=Math.round(fraction(e.clientX));
              settle(target);
              onSelectView(TAB_IDS[target]);
              setPreview(null);
            }
            start.current=null;
          }}
          onPointerCancel={()=>{start.current=null; setPreview(null); settle(activeIdx);}}
          onClickCapture={e=>{
            if (cancelClick.current && e.detail!==0) {e.stopPropagation(); cancelClick.current=false;}
          }}>
          <motion.span className="mobile-tab-indicator" aria-hidden="true" style={{x}}
            animate={{scale:preview===null || reduce ? 1 : 1.08}}
            transition={{type:'spring', stiffness:500, damping:30}} />

          {tabs.map((tab,index) => {
            const isActive = (preview ?? activeIdx) === index;
            return (
              <button
                key={tab.id}
                type="button"
                className={`mobile-tab-btn ${isActive ? 'is-active' : ''}`}
                aria-current={activeView === tab.id ? 'page' : undefined}
                onClick={() => onSelectView(tab.id)}
              >
                <motion.span initial={false}
                  animate={{scale:isActive && !reduce ? 1.08 : 1, y:isActive && !reduce ? -1 : 0}}
                  transition={{type:'spring', stiffness:555, damping:22}}
                  style={{ position: 'relative', display: 'inline-flex' }}>
                  {tab.icon}
                  {tab.badge !== undefined && (
                    <span
                      className="tabular-nums mobile-tab-badge"
                      aria-label={`${tab.badge} 个常用项目`}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </motion.span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <motion.button whileTap={reduce ? undefined : {scale:.9, rotate:12}}
          transition={{type:'spring', stiffness:520, damping:25}}
          type="button"
          className="btn-prominent mobile-compose-fab"
          onTap={event => {
            // A touch immediately after dragging the tab bar can finish without a synthetic click.
            if ('pointerType' in event && event.pointerType === 'touch') {
              window.clearTimeout(composeTap.current);
              composeTap.current = window.setTimeout(onAddProject, 100);
            }
          }}
          onClick={() => {
            window.clearTimeout(composeTap.current);
            onAddProject();
          }}
          aria-label="添加项目"
        >
          <Plus size={26} strokeWidth={2.4} />
        </motion.button>
      </div>
    );
  }
);
