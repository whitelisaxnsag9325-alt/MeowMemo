import { OnlineManager } from './OnlineManager';
import React from 'react';
import { ArrowRight, Plus, SlidersHorizontal } from 'lucide-react';
import { PlatformMeta, ProjectItem } from '../types/project';
import { getPlatformVars, PlatformIcon } from './icons/PlatformIcons';

import { Discovery } from '../utils/useDiscovery';
import { Candidate, installerReleaseUrl } from '../utils/discovery';
import { DiscoveryPanel } from './DiscoveryPanel';

interface PlatformsOverviewProps {
  discovery: Discovery;
  onCollect: (items: Candidate[]) => void;
  platforms: PlatformMeta[];
  projects: ProjectItem[];
  onOpenPlatform: (platformId: string) => void;
  onAddToPlatform: (platformId: string) => void;
  onOpenPlatformManager: () => void;
}

export const PlatformsOverview: React.FC<PlatformsOverviewProps> = React.memo(
  ({
    discovery,
    onCollect,
    platforms,
    projects,
    onOpenPlatform,
    onAddToPlatform,
    onOpenPlatformManager,
  }) => {
    return (
      <div className="platforms-overview-wrap ios-view-enter">
        <div className="platforms-overview-top">
          <div>
            <h2 className="overview-heading">按平台浏览</h2>
            <p className="overview-subtext">
              前台自动检查，收录前可预览。
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={onOpenPlatformManager}
          >
            <SlidersHorizontal size={16} />
            <span>管理平台</span>
          </button>
        </div>

        <div className="platforms-grid">
          {platforms.map((platform) => {
            const items = projects.filter((p) => p.platformId === platform.id);
            const preview = items.slice(0, 2);

            return (
              <section
                key={platform.id}
                className={`platform-overview-card ${platform.featured ? 'is-featured' : ''}`}
                style={getPlatformVars(platform)}
                aria-label={`${platform.name} 平台，共 ${items.length} 个项目`}
              >
                <div className="platform-ov-head">
                  <div className="platform-ov-identity">
                    <span className="platform-ov-icon-box">
                      <PlatformIcon iconKey={platform.iconKey} size={22} />
                    </span>
                    <div>
                      <div className="platform-ov-name-row">
                        <h3 className="platform-ov-name">{platform.name}</h3>
                        {platform.featured && (
                          <span className="platform-featured-pill">常用</span>
                        )}
                        {platform.isCustom && (
                          <span className="platform-custom-pill">自定义</span>
                        )}
                      </div>
                      <p className="platform-ov-desc">{platform.description}</p>
                    </div>
                  </div>
                  <span className="platform-ov-count tabular-nums">{items.length}</span>
                </div>

                {preview.length > 0 && (
                  <div className="platform-ov-preview-list">
                    {preview.map((item) => (
                      <a
                        key={item.id}
                        href={installerReleaseUrl(item.url) ?? item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="platform-ov-preview-link"
                      >
                        <span className="platform-ov-preview-dot" aria-hidden="true" />
                        <span className="platform-ov-preview-title">{item.name}</span>
                      </a>
                    ))}
                  </div>
                )}

                <div className="platform-ov-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ flex: 1, minHeight: 40, fontSize: '0.86rem' }}
                    onClick={() => onOpenPlatform(platform.id)}
                  >
                    <span>查看项目</span>
                    <ArrowRight size={15} />
                  </button>
                  <OnlineManager platform={platform.id} />
                  <button
                    type="button"
                    className="platform-ov-add-btn"
                    onClick={() => onAddToPlatform(platform.id)}
                    aria-label={`向 ${platform.name} 添加项目`}
                    title={`添加到 ${platform.name}`}
                  >
                    <Plus size={18} strokeWidth={2.2} />
                    <span>添加</span>
                  </button>
                </div>

                {(platform.id === 'github' || platform.id === 'tencent') && (
                  <DiscoveryPanel source={platform.id} discovery={discovery} onCollect={onCollect} />
                )}
              </section>
            );
          })}
        </div>
      </div>
    );
  }
);
