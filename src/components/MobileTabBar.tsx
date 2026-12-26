import React from 'react';
import { motion } from 'framer-motion';
import { CalendarHeart, Layers, Plus } from 'lucide-react';
import { NavSection } from '../types/memo';
import { GoldenBellIcon } from './icons/MeowArtwork';

interface MobileTabBarProps {
  activeSection: NavSection;
  reminderCount: number;
  onSelectSection: (section: NavSection) => void;
  onCreateNote: () => void;
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeSection,
  reminderCount,
  onSelectSection,
  onCreateNote,
}) => {
  const tabs: { id: NavSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'all', label: '备忘', icon: <Layers size={19} strokeWidth={1.9} /> },
    {
      id: 'folded',
      label: '折角',
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
    {
      id: 'reminders',
      label: '提醒',
      icon: <GoldenBellIcon size={19} filled={reminderCount > 0} />,
      badge: reminderCount > 0 ? reminderCount : undefined,
    },
    { id: 'calendar', label: '日历', icon: <CalendarHeart size={19} strokeWidth={1.9} /> },
  ];

  return (
    <div className="mobile-tabbar-wrap">
      {/* Strictly Navigation-Only Floating Liquid Glass Tab Bar (tab-bars.md) */}
      <nav className="mobile-tabbar liquid-glass" aria-label="底部导航栏">
        {tabs.map((tab) => {
          const isActive =
            activeSection === tab.id || (tab.id === 'all' && activeSection === 'notebook');
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-tab-btn ${isActive ? 'is-active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectSection(tab.id)}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  className="sidebar-active-pill"
                  style={{ borderRadius: 'var(--radius-pill)' }}
                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                />
              )}
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                {tab.icon}
                {tab.badge !== undefined && (
                  <span
                    className="tabular-nums"
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -9,
                      minWidth: 16,
                      height: 16,
                      padding: '0 4px',
                      borderRadius: 99,
                      background: 'var(--signal-danger)',
                      color: '#fff',
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Separate One-Handed Compose Prominent Action */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        className="btn-prominent mobile-compose-fab"
        onClick={onCreateNote}
        aria-label="新建备忘"
      >
        <Plus size={24} strokeWidth={2.4} />
      </motion.button>
    </div>
  );
};
