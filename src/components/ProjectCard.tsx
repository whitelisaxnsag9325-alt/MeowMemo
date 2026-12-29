import { OnlineManager } from './OnlineManager';
import React, { useState } from 'react';
import {
  Check,
  Copy,
  ArrowUpRight,
  Link2,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import { PlatformMeta, ProjectItem } from '../types/project';
import { formatDisplayUrl, formatRelativeDate } from '../utils/storage';
import { getPlatformVars, PlatformIcon } from './icons/PlatformIcons';

interface ProjectCardProps {
  project: ProjectItem;
  platform: PlatformMeta;
  layoutMode: 'grid' | 'list';
  isFresh?: boolean;
  onVisit: (project: ProjectItem, targetUrl?: string) => void;
  onCopyUrl: (project: ProjectItem) => void;
  onToggleStar: (projectId: string) => void;
  onEdit: (project: ProjectItem) => void;
  onDelete: (projectId: string) => void;
  onSelectPlatform: (platformId: string) => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = React.memo(
  ({
    project,
    platform,
    layoutMode,
    isFresh = false,
    onVisit,
    onCopyUrl,
    onToggleStar,
    onEdit,
    onDelete,
    onSelectPlatform,
  }) => {
    const [justStarred, setJustStarred] = useState(false);
    const [copied, setCopied] = useState(false);
    const displayUrl = formatDisplayUrl(project.url);

    const handleCopy = (e: React.MouseEvent) => {
      e.stopPropagation();
      onCopyUrl(project);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };

    return (
      <article
        className={`project-card ${layoutMode === 'list' ? 'is-list' : 'is-grid'} ${
          isFresh ? 'is-fresh-arrival' : ''
        }`}
        style={getPlatformVars(platform)}
        aria-label={`${project.name}（${platform.name}）`}
      >
        {/* Top Row: Platform Badge + Quick Star / Edit Controls */}
        <div className="project-card-head">
          <button
            type="button"
            className="platform-chip-badge"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPlatform(platform.id);
            }}
            aria-label={`筛选 ${platform.name} 项目`}
            title={`仅看 ${platform.name} 项目`}
          >
            <PlatformIcon iconKey={platform.iconKey} size={24} />
          </button>
          <a className="project-identity" href={project.url} title={project.url}
            target="_blank" rel="noopener noreferrer" onClick={() => onVisit(project)}>
            <h3 className="project-card-title">{project.name.replaceAll(' · ', '\u00a0· ')}</h3>
            <span className="project-location">
              <span>{platform.name}</span>
              <span className="project-url-path">{displayUrl.path && displayUrl.path !== '/' ? displayUrl.path : displayUrl.host}</span>
            </span>
          </a>

          <div className="project-card-head-actions">
            <button
              type="button"
              className={`card-icon-btn ${project.starred ? 'is-starred' : ''}`}
              aria-pressed={project.starred}
              aria-label={project.starred ? '取消常用星标' : '标为常用项目'}
              title={project.starred ? '取消常用' : '标为常用'}
              onClick={(e) => {
                e.stopPropagation();
                setJustStarred(!project.starred);
                onToggleStar(project.id);
              }}
            >
              <Star
                className={justStarred && project.starred ? 'star-arrive' : undefined}
                onAnimationEnd={() => setJustStarred(false)}
                size={20}
                strokeWidth={1.9}
                fill={project.starred ? 'currentColor' : 'none'}
              />
            </button>
            <button
              type="button"
              className="card-icon-btn"
              aria-label={`编辑 ${project.name}`}
              title="编辑项目"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(project);
              }}
            >
              <Pencil size={17} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className="card-icon-btn is-danger-hover desktop-only-action"
              aria-label={`从本机移除 ${project.name}`}
              title="从本机移除"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(project.id);
              }}
            >
              <Trash2 size={17} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {project.description && <p className="project-card-desc">{project.description}</p>}
        <div className="project-card-meta tabular-nums">
          <div className="project-card-tags">
            {project.tags.map(tag => <span key={tag} className="project-tag-chip">#{tag}</span>)}
          </div>
          <span>{project.lastVisitedAt
            ? '访问于 ' + formatRelativeDate(project.lastVisitedAt)
            : '更新于 ' + formatRelativeDate(project.updatedAt)}</span>
        </div>

        {/* Action Footer: 40-44px Clear Controls */}
        <div className="project-card-footer">
          <div className="project-card-cta-row">
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-open" aria-label="打开项目"
              onClick={() => onVisit(project)}
            >
              <span>打开</span><ArrowUpRight size={17} strokeWidth={2} aria-hidden="true" />
            </a>

            <button
              type="button"
              className={`card-action-secondary ${copied ? 'is-copied' : ''}`}
              title={copied ? '已复制' : '复制网址'}
              aria-label={copied ? '已复制' : '复制网址'}
              onClick={handleCopy}
            >
              {copied ? (
                <Check size={15} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Copy size={15} strokeWidth={1.95} aria-hidden="true" />
              )}
              <span>{copied ? '已复制' : '复制'}</span>
            </button>

            {project.secondaryLink && (
              <a
                href={project.secondaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="card-action-secondary"
                title={project.secondaryLink.url} aria-label={project.secondaryLink.label}
                onClick={() => onVisit(project, project.secondaryLink?.url)}
              >
                <Link2 size={17} strokeWidth={1.9} aria-hidden="true" />
                <span>{project.secondaryLink.label === 'GitHub 仓库' ? '仓库' : project.secondaryLink.label}</span>
              </a>
            )}
            <OnlineManager platform={project.platformId} project={project} />
          </div>
        </div>
      </article>
    );
  }
);
