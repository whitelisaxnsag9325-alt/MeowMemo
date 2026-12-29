import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ClipboardPaste,
  Link2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { PlatformIconKey, PlatformMeta, ProjectItem } from '../types/project';
import {
  CUSTOM_PLATFORM_ICONS,
  CUSTOM_PLATFORM_PALETTES,
  findPlatform,
  inferFromUrl,
} from '../data/platforms';
import { isValidHttpUrl, normalizeUrl } from '../utils/storage';
import { getPlatformVars, PlatformIcon } from './icons/PlatformIcons';

export interface ProjectDraftPayload {
  name: string;
  platformId: string;
  url: string;
  secondaryLink?: { label: string; url: string };
  description: string;
  tags: string[];
  starred: boolean;
}

interface ProjectFormSheetProps {
  open: boolean;
  editingProject: ProjectItem | null;
  presetPlatformId?: string | null;
  platforms: PlatformMeta[];
  onCreateCustomPlatform: (input: {
    name: string;
    iconKey: PlatformIconKey;
    accentLight: string;
    accentDark: string;
  }) => PlatformMeta;
  onSave: (payload: ProjectDraftPayload, editingId?: string) => void;
  onDelete?: (projectId: string) => void;
  onClose: () => void;
}

export const ProjectFormSheet: React.FC<ProjectFormSheetProps> = ({
  open,
  editingProject,
  presetPlatformId,
  platforms,
  onCreateCustomPlatform,
  onSave,
  onDelete,
  onClose,
}) => {
  const [platformId, setPlatformId] = useState<string>('github');
  const [platformTouched, setPlatformTouched] = useState(false);
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [secondaryOpen, setSecondaryOpen] = useState(false);
  const [secondaryLabel, setSecondaryLabel] = useState('演示地址');
  const [secondaryUrl, setSecondaryUrl] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [starred, setStarred] = useState(false);

  // Inline custom platform mini-creator
  const [newPlatformOpen, setNewPlatformOpen] = useState(false);
  const [newPlatformName, setNewPlatformName] = useState('');
  const [newPlatformIcon, setNewPlatformIcon] = useState<PlatformIconKey>('globe');
  const [newPlatformPaletteId, setNewPlatformPaletteId] = useState(
    CUSTOM_PLATFORM_PALETTES[0].id
  );

  const [urlError, setUrlError] = useState('');
  const [pasteHint, setPasteHint] = useState('');
  const [autoDetectedNote, setAutoDetectedNote] = useState('');

  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setUrlError('');
    setPasteHint('');
    setAutoDetectedNote('');
    setNewPlatformOpen(false);
    setNewPlatformName('');
    setTagDraft('');

    if (editingProject) {
      setPlatformId(editingProject.platformId);
      setPlatformTouched(true);
      setUrl(editingProject.url);
      setName(editingProject.name);
      setDescription(editingProject.description);
      setTags(editingProject.tags);
      setStarred(editingProject.starred);
      if (editingProject.secondaryLink) {
        setSecondaryOpen(true);
        setSecondaryLabel(editingProject.secondaryLink.label);
        setSecondaryUrl(editingProject.secondaryLink.url);
      } else {
        setSecondaryOpen(false);
        setSecondaryLabel('演示地址');
        setSecondaryUrl('');
      }
    } else {
      const initialPlatform = presetPlatformId || 'github';
      setPlatformId(initialPlatform);
      setPlatformTouched(Boolean(presetPlatformId));
      setUrl('');
      setName('');
      setDescription('');
      setTags([]);
      setStarred(false);
      setSecondaryOpen(false);
      setSecondaryLabel(initialPlatform === 'github' ? '线上预览' : '控制台');
      setSecondaryUrl('');
    }
  }, [open, editingProject, presetPlatformId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const platformOptions = useMemo(() => {
    const original = editingProject?.platformId ?? presetPlatformId;
    if (!original || platforms.some((p) => p.id === original)) return platforms;
    return [...platforms, { ...findPlatform(original, []), id: original }];
  }, [editingProject, presetPlatformId, platforms]);

  const currentPlatform = useMemo(
    () => platformOptions.find((p) => p.id === platformId) ?? platformOptions[0],
    [platformOptions, platformId]
  );

  const inferred = useMemo(() => inferFromUrl(url), [url]);

  const applyUrlInference = (nextUrl: string, allowPlatformAutoSwitch: boolean) => {
    const res = inferFromUrl(nextUrl);
    if (allowPlatformAutoSwitch && res.platformId && res.platformId !== platformId) {
      const matched = platforms.find((p) => p.id === res.platformId);
      if (matched) {
        setPlatformId(matched.id);
        setAutoDetectedNote(`已自动识别为 ${matched.name}`);
      }
    }
  };

  const handleUrlChange = (val: string) => {
    setUrl(val);
    setUrlError('');
    setPasteHint('');
    if (!val.trim()) {
      setAutoDetectedNote('');
      return;
    }
    applyUrlInference(val, !platformTouched);
  };

  const handlePasteUrl = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setPasteHint('请直接在输入框长按粘贴网址');
        urlInputRef.current?.focus();
        return;
      }
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setPasteHint('剪贴板暂无内容');
        return;
      }
      setUrl(text);
      setUrlError('');
      setPasteHint('已粘贴网址');
      applyUrlInference(text, !platformTouched);
      const res = inferFromUrl(text);
      if (!name.trim() && res.suggestedName) {
        setName(res.suggestedName);
      }
    } catch {
      setPasteHint('请直接在输入框内长按粘贴');
      urlInputRef.current?.focus();
    }
  };

  const handleAddTag = () => {
    const cleaned = tagDraft.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (!tags.includes(cleaned) && tags.length < 6) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft('');
  };

  const handleCreateInlinePlatform = () => {
    const trimmed = newPlatformName.trim();
    if (!trimmed) return;
    const palette =
      CUSTOM_PLATFORM_PALETTES.find((p) => p.id === newPlatformPaletteId) ??
      CUSTOM_PLATFORM_PALETTES[0];
    const created = onCreateCustomPlatform({
      name: trimmed,
      iconKey: newPlatformIcon,
      accentLight: palette.light,
      accentDark: palette.dark,
    });
    setPlatformId(created.id);
    setPlatformTouched(true);
    setNewPlatformName('');
    setNewPlatformOpen(false);
    setAutoDetectedNote(`已创建并选择平台「${created.name}」`);
  };

  const isUrlValid = isValidHttpUrl(url);
  const canSubmit = Boolean(name.trim() && isUrlValid);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHttpUrl(url)) {
      setUrlError('请输入有效的项目网址（如 https://github.com/user/repo）');
      urlInputRef.current?.focus();
      return;
    }
    const finalName = name.trim() || inferred.suggestedName || '';
    if (!finalName) return;

    const cleanSecondaryUrl = secondaryUrl.trim();
    const validSecondary =
      secondaryOpen && cleanSecondaryUrl && isValidHttpUrl(cleanSecondaryUrl)
        ? {
            label: secondaryLabel.trim() || '附属链接',
            url: normalizeUrl(cleanSecondaryUrl),
          }
        : undefined;

    onSave(
      {
        name: finalName,
        platformId,
        url: normalizeUrl(url),
        secondaryLink: validSecondary,
        description: description.trim(),
        tags,
        starred,
      },
      editingProject?.id
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal is-wide liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-form-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            <form onSubmit={handleSubmit} className="sheet-form-wrap">
              <div className="sheet-header">
                <button type="button" className="glass-btn" onClick={onClose}>
                  取消
                </button>
                <h2 id="project-form-title" className="sheet-title">
                  {editingProject ? '编辑项目' : '添加个人项目'}
                </h2>
                <button
                  type="submit"
                  className="btn-prominent"
                  disabled={!canSubmit}
                  style={{ minHeight: 38, padding: '6px 16px', fontSize: '0.88rem' }}
                >
                  <Check size={16} strokeWidth={2.3} />
                  <span>{editingProject ? '保存' : '添加'}</span>
                </button>
              </div>

              <div className="sheet-body form-sheet-body">
                {/* Step 1: Visual Platform Picker (GitHub & 腾讯云 highlighted first) */}
                <section className="form-section" aria-label="选择项目平台">
                  <div className="form-label-row">
                    <label className="form-label">选择所属平台</label>
                    {autoDetectedNote && (
                      <span className="form-detect-pill">
                        <Sparkles size={13} aria-hidden="true" />
                        <span>{autoDetectedNote}</span>
                      </span>
                    )}
                  </div>

                  <div className="platform-picker-grid" role="radiogroup" aria-label="所属平台">
                    {platformOptions.map((plt) => {
                      const active = platformId === plt.id;
                      return (
                        <button
                          key={plt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`platform-pick-btn ${active ? 'is-selected' : ''} ${
                            plt.featured ? 'is-featured' : ''
                          }`}
                          style={getPlatformVars(plt)}
                          onClick={() => {
                            setPlatformId(plt.id);
                            setPlatformTouched(true);
                            setAutoDetectedNote('');
                          }}
                        >
                          <span className="platform-pick-icon">
                            <PlatformIcon iconKey={plt.iconKey} size={18} />
                          </span>
                          <span className="platform-pick-name">{plt.name}</span>
                          {active && (
                            <span className="platform-pick-check" aria-hidden="true">
                              <Check size={13} strokeWidth={2.6} />
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      className={`platform-pick-btn is-add-custom ${
                        newPlatformOpen ? 'is-selected' : ''
                      }`}
                      onClick={() => setNewPlatformOpen((v) => !v)}
                    >
                      <span className="platform-pick-icon">
                        <Plus size={18} />
                      </span>
                      <span className="platform-pick-name">自定义平台</span>
                    </button>
                  </div>

                  {newPlatformOpen && (
                    <div className="inline-platform-creator">
                      <div className="inline-creator-row">
                        <input
                          type="text"
                          value={newPlatformName}
                          onChange={(e) => setNewPlatformName(e.target.value)}
                          placeholder="输入新平台名称（如 飞书、Hugging Face、自建服务器）"
                          className="form-input"
                          maxLength={24}
                        />
                        <button
                          type="button"
                          className="btn-prominent"
                          disabled={!newPlatformName.trim()}
                          style={{ minHeight: 42, padding: '8px 16px', fontSize: '0.86rem' }}
                          onClick={handleCreateInlinePlatform}
                        >
                          创建
                        </button>
                      </div>

                      <div className="inline-creator-options">
                        <div className="creator-swatch-group" aria-label="选择平台图标">
                          {CUSTOM_PLATFORM_ICONS.map((ic) => (
                            <button
                              key={ic.key}
                              type="button"
                              className={`creator-chip ${
                                newPlatformIcon === ic.key ? 'is-active' : ''
                              }`}
                              onClick={() => setNewPlatformIcon(ic.key)}
                              title={ic.label}
                            >
                              <PlatformIcon iconKey={ic.key} size={15} />
                              <span>{ic.label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="creator-color-group" aria-label="选择平台色标">
                          {CUSTOM_PLATFORM_PALETTES.map((pal) => (
                            <button
                              key={pal.id}
                              type="button"
                              aria-label={pal.label}
                              title={pal.label}
                              className={`color-dot-btn ${
                                newPlatformPaletteId === pal.id ? 'is-active' : ''
                              }`}
                              style={{ backgroundColor: pal.light }}
                              onClick={() => setNewPlatformPaletteId(pal.id)}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Step 2: Project URL with One-Tap Paste & Auto-Detection */}
                <section className="form-section">
                  <div className="form-label-row">
                    <label htmlFor="project-url-input" className="form-label">
                      项目网址 <span className="required-mark">*</span>
                    </label>
                    {pasteHint && <span className="form-subtle-hint">{pasteHint}</span>}
                  </div>
                  <div className="url-input-group">
                    <input
                      ref={urlInputRef}
                      id="project-url-input"
                      type="url"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      value={url}
                      onChange={(e) => handleUrlChange(e.target.value)}
                      placeholder={
                        currentPlatform?.urlPlaceholder || 'https://github.com/username/project'
                      }
                      className={`form-input has-trailing-btn ${urlError ? 'is-error' : ''}`}
                      required
                    />
                    <button
                      type="button"
                      className="input-trailing-btn"
                      onClick={handlePasteUrl}
                      title="从剪贴板粘贴网址"
                    >
                      <ClipboardPaste size={16} />
                      <span>粘贴</span>
                    </button>
                  </div>
                  {urlError && <div className="form-error-msg">{urlError}</div>}
                </section>

                {/* Step 3: Project Name */}
                <section className="form-section">
                  <div className="form-label-row">
                    <label htmlFor="project-name-input" className="form-label">
                      项目名称 <span className="required-mark">*</span>
                    </label>
                    {!name.trim() && inferred.suggestedName && (
                      <button
                        type="button"
                        className="suggest-name-chip"
                        onClick={() => setName(inferred.suggestedName!)}
                      >
                        <Sparkles size={13} />
                        <span>填入：{inferred.suggestedName}</span>
                      </button>
                    )}
                  </div>
                  <input
                    id="project-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例如：个人博客、小程序后端、AI 助手"
                    className="form-input"
                    maxLength={80}
                    required
                  />
                </section>

                {/* Step 4: Optional Description */}
                <section className="form-section">
                  <label htmlFor="project-desc-input" className="form-label">
                    项目简介（选填）
                  </label>
                  <textarea
                    id="project-desc-input"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="记录项目用途、部署说明或环境备注…"
                    className="form-textarea"
                    maxLength={240}
                  />
                </section>

                {/* Step 5: Optional Secondary Link (Preview / Console / Repo) */}
                <section className="form-section">
                  {!secondaryOpen ? (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ alignSelf: 'flex-start', minHeight: 40, fontSize: '0.86rem' }}
                      onClick={() => setSecondaryOpen(true)}
                    >
                      <Link2 size={16} />
                      <span>添加附属网址（如线上演示 / 控制台）</span>
                    </button>
                  ) : (
                    <div className="secondary-link-box">
                      <div className="form-label-row">
                        <span className="form-label">附属网址（选填）</span>
                        <button
                          type="button"
                          className="text-action-btn"
                          onClick={() => {
                            setSecondaryOpen(false);
                            setSecondaryUrl('');
                          }}
                        >
                          移除
                        </button>
                      </div>
                      <div className="secondary-link-fields">
                        <input
                          type="text"
                          value={secondaryLabel}
                          onChange={(e) => setSecondaryLabel(e.target.value)}
                          placeholder="链接名称（如 控制台 / 预览）"
                          aria-label="附属网址名称"
                          className="form-input secondary-label-input"
                          maxLength={16}
                        />
                        <input
                          type="url"
                          inputMode="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={secondaryUrl}
                          onChange={(e) => setSecondaryUrl(e.target.value)}
                          placeholder="https://..."
                          aria-label="附属网址地址"
                          className="form-input"
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* Step 6: Tags & Star Toggle */}
                <section className="form-section">
                  <label htmlFor="project-tag-input" className="form-label">
                    标签（选填，回车添加）
                  </label>
                  <div className="tag-editor-wrap">
                    {tags.map((tag) => (
                      <span key={tag} className="project-tag-pill">
                        <span>#{tag}</span>
                        <button
                          type="button"
                          aria-label={`移除标签 ${tag}`}
                          onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                    {tags.length < 6 && (
                      <div className="tag-input-inline">
                        <input
                          id="project-tag-input"
                          type="text"
                          value={tagDraft}
                          onChange={(e) => setTagDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }}
                          placeholder="如：前端 / 生产 / 个人工具"
                          className="tag-add-input"
                          maxLength={18}
                        />
                        {tagDraft.trim() && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ minHeight: 36, padding: '4px 12px', fontSize: '0.82rem' }}
                            onClick={handleAddTag}
                          >
                            添加
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                <div className="form-switch-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Star
                      size={18}
                      style={{ color: starred ? 'var(--signal-star)' : 'var(--ink-tertiary)' }}
                      fill={starred ? 'currentColor' : 'none'}
                    />
                    <div>
                      <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>设为常用星标</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                        优先置顶展示，并在「常用」标签中一键直达
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={starred}
                    aria-label="设为常用星标开关"
                    className="ios-switch"
                    onClick={() => setStarred((v) => !v)}
                  >
                    <span className="ios-switch-thumb" aria-hidden="true" />
                  </button>
                </div>

                {editingProject && onDelete && (
                  <div style={{ paddingTop: 6, display: 'flex', justifyContent: 'flex-start' }}>
                    <button
                      type="button"
                      className="btn-destructive"
                      onClick={() => {
                        onDelete(editingProject.id);
                        onClose();
                      }}
                    >
                      <Trash2 size={16} />
                      <span>从本机移除</span>
                    </button>
                  </div>
                )}
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
