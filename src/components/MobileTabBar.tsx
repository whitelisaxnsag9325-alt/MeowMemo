import React from 'react';
import { CalendarHeart, CheckCircle2, Layers, Plus } from 'lucide-react';
import { NavSection } from '../types/memo';

interface MobileTabBarProps {
  activeSection: NavSection;
  actionCount: number;
  onSelectSection: (section: NavSection) => void;
  onCreateNote: () => void;
}

const TAB_IDS: NavSection[] = ['all', 'reminders', 'folded', 'calendar'];

export const MobileTabBar: React.FC<MobileTabBarProps> = React.memo(
  ({ activeSection, actionCount, onSelectSection, onCreateNote }) => {
    const tabs: { id: NavSection; label: string; icon: React.ReactNode; badge?: number }[] = [
      { id: 'all', label: '备忘', icon: <Layers size={21} strokeWidth={1.9} /> },
      {
        id: 'reminders',
        label: '待办',
        icon: <CheckCircle2 size={21} strokeWidth={1.9} />,
        badge: actionCount > 0 ? actionCount : undefined,
      },
      {
        id: 'folded',
        label: '置顶',
        icon: (
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 4.8C5 3.8 5.8 3 6.8 3H14.5L19 7.5V19.2C19 20.2 18.2 21 17.2 21H6.8C5.8 21 5 20.2 5 19.2V4.8Z"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M14 3V8H19" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          </svg>
        ),
      },
      { id: 'calendar', label: '日历', icon: <CalendarHeart size={21} strokeWidth={1.9} /> },
    ];

    const activeIdx = TAB_IDS.indexOf(activeSection);

    return (
      <div className="mobile-tabbar-wrap">
        <nav className="mobile-tabbar liquid-glass" aria-label="底部导航栏">
          {/* Pure GPU-composited sliding pill indicator (120fps off-main-thread, 0 layoutId reflow) */}
          {activeIdx >= 0 && (
            <span
              className="mobile-tab-indicator"
              aria-hidden="true"
              style={{ transform: `translate3d(${activeIdx * 100}%, 0, 0)` }}
            />
          )}

          {tabs.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`mobile-tab-btn ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(tab.id)}
              >
                <span style={{ position: 'relative', display: 'inline-flex' }}>
                  {tab.icon}
                  {tab.badge !== undefined && (
                    <span
                      className="tabular-nums"
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -10,
                        minWidth: 18,
                        height: 18,
                        padding: '0 5px',
                        borderRadius: 99,
                        background: 'var(--signal-danger)',
                        color: '#fff',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className="btn-prominent mobile-compose-fab"
          onClick={onCreateNote}
          aria-label="新建备忘"
        >
          <Plus size={26} strokeWidth={2.4} />
        </button>
      </div>
    );
  }
);
