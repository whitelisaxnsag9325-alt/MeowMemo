import { OnlineManager } from './OnlineManager';
import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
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
            title={`仅看 ${platform.name} 项目`}
          >
            <PlatformIcon iconKey={platform.iconKey} size={15} />
            <span>{platform.name}</span>
          </button>

          <div className="project-card-head-actions">
            <button
              type="button"
              className={`card-icon-btn ${project.starred ? 'is-starred' : ''}`}
              aria-pressed={project.starred}
              aria-label={project.starred ? '取消常用星标' : '标为常用项目'}
              title={project.starred ? '取消常用' : '标为常用'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar(project.id);
              }}
            >
              <Star
                size={18}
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

        {/* Main Content: Name, Description, URL Strip & Tags */}
        <div className="project-card-body">
          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="project-title-link"
            onClick={() => onVisit(project)}
          >
            <h3 className="project-card-title">{project.name}</h3>
          </a>

          {project.description && (
            <p className="project-card-desc">{project.description}</p>
          )}

          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="project-url-strip"
            title={project.url}
            onClick={() => onVisit(project)}
          >
            <span className="project-url-host">{displayUrl.host}</span>
            {displayUrl.path && (
              <span className="project-url-path">{displayUrl.path}</span>
            )}
          </a>

          {project.tags.length > 0 && (
            <div className="project-card-tags">
              {project.tags.map((tag) => (
                <span key={tag} className="project-tag-chip">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Action Footer: 40-44px Clear Controls */}
        <div className="project-card-footer">
          <div className="project-card-cta-row">
            <a
              href={project.url}
              target="_blank"
              rel="noopener noreferrer"
              className="card-action-open"
              onClick={() => onVisit(project)}
            >
              <ExternalLink size={16} strokeWidth={2} aria-hidden="true" />
              <span>打开项目</span>
            </a>

            <button
              type="button"
              className={`card-action-secondary ${copied ? 'is-copied' : ''}`}
              onClick={handleCopy}
            >
              {copied ? (
                <Check size={15} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <Copy size={15} strokeWidth={1.95} aria-hidden="true" />
              )}
              <span>{copied ? '已复制' : '复制网址'}</span>
            </button>

            {project.secondaryLink && (
              <a
                href={project.secondaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="card-action-secondary"
                title={project.secondaryLink.url}
                onClick={() => onVisit(project, project.secondaryLink?.url)}
              >
                <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                <span>{project.secondaryLink.label}</span>
              </a>
            )}
          </div>

          <div className="project-card-meta tabular-nums">
            <span>
              {project.lastVisitedAt
                ? `访问于 ${formatRelativeDate(project.lastVisitedAt)}`
                : `更新于 ${formatRelativeDate(project.updatedAt)}`}
            </span>
            <OnlineManager platform={project.platformId} project={project} />
          </div>
        </div>
      </article>
    );
  }
);
