import React from 'react';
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

    return (
      <div className="mobile-tabbar-wrap">
        <nav className="mobile-tabbar liquid-glass" aria-label="底部导航栏">
          {activeIdx >= 0 && (
            <span
              className="mobile-tab-indicator"
              aria-hidden="true"
              style={{ transform: `translate3d(${activeIdx * 100}%, 0, 0)` }}
            />
          )}

          {tabs.map((tab) => {
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`mobile-tab-btn ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(tab.id)}
              >
                <span style={{ position: 'relative', display: 'inline-flex' }}>
                  {tab.icon}
                  {tab.badge !== undefined && (
                    <span
                      className="tabular-nums mobile-tab-badge"
                      aria-label={`${tab.badge} 个常用项目`}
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
          onClick={onAddProject}
          aria-label="添加项目"
        >
          <Plus size={26} strokeWidth={2.4} />
        </button>
      </div>
    );
  }
);
