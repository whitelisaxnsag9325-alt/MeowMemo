import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Trash2 } from 'lucide-react';
import { PlatformIconKey, PlatformMeta } from '../types/project';
import {
  BUILTIN_PLATFORMS,
  CUSTOM_PLATFORM_ICONS,
  CUSTOM_PLATFORM_PALETTES,
} from '../data/platforms';
import { getPlatformVars, PlatformIcon } from './icons/PlatformIcons';

interface PlatformManagerSheetProps {
  open: boolean;
  customPlatforms: PlatformMeta[];
  platformCounts: Record<string, number>;
  onCreateCustomPlatform: (input: {
    name: string;
    description?: string;
    iconKey: PlatformIconKey;
    accentLight: string;
    accentDark: string;
  }) => PlatformMeta;
  onDeleteCustomPlatform: (platformId: string) => void;
  onClose: () => void;
}

export const PlatformManagerSheet: React.FC<PlatformManagerSheetProps> = ({
  open,
  customPlatforms,
  platformCounts,
  onCreateCustomPlatform,
  onDeleteCustomPlatform,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconKey, setIconKey] = useState<PlatformIconKey>('globe');
  const [paletteId, setPaletteId] = useState(CUSTOM_PLATFORM_PALETTES[0].id);

  useEffect(() => {
    if (!open) return;
    setName('');
    setDescription('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const pal =
      CUSTOM_PLATFORM_PALETTES.find((p) => p.id === paletteId) ??
      CUSTOM_PLATFORM_PALETTES[0];
    onCreateCustomPlatform({
      name: trimmed,
      description: description.trim() || '自定义个人项目平台',
      iconKey,
      accentLight: pal.light,
      accentDark: pal.dark,
    });
    setName('');
    setDescription('');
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
            aria-labelledby="platform-manager-title"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            <div className="sheet-header">
              <button type="button" className="glass-btn" onClick={onClose}>
                关闭
              </button>
              <h2 id="platform-manager-title" className="sheet-title">
                管理项目平台
              </h2>
              <button
                type="button"
                className="btn-prominent"
                style={{ minHeight: 38, padding: '6px 16px', fontSize: '0.86rem' }}
                onClick={onClose}
              >
                <Check size={16} />
                <span>完成</span>
              </button>
            </div>

            <div className="sheet-body form-sheet-body">
              {/* Create new custom platform */}
              <form onSubmit={handleAdd} className="manager-create-card">
                <div className="form-label">新增自定义平台</div>
                <div className="inline-creator-row">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="平台名称（如 Hugging Face、自建 NAS、飞书）"
                    className="form-input"
                    maxLength={24}
                    required
                  />
                  <button
                    type="submit"
                    className="btn-prominent"
                    disabled={!name.trim()}
                    style={{ minHeight: 42, padding: '8px 16px', fontSize: '0.88rem' }}
                  >
                    <Plus size={16} />
                    <span>新增</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="平台简短说明（选填）"
                  className="form-input"
                  maxLength={60}
                />

                <div className="inline-creator-options">
                  <div className="creator-swatch-group">
                    {CUSTOM_PLATFORM_ICONS.map((ic) => (
                      <button
                        key={ic.key}
                        type="button"
                        className={`creator-chip ${iconKey === ic.key ? 'is-active' : ''}`}
                        onClick={() => setIconKey(ic.key)}
                      >
                        <PlatformIcon iconKey={ic.key} size={15} />
                        <span>{ic.label}</span>
                      </button>
                    ))}
                  </div>
                  <div className="creator-color-group">
                    {CUSTOM_PLATFORM_PALETTES.map((pal) => (
                      <button
                        key={pal.id}
                        type="button"
                        aria-label={pal.label}
                        title={pal.label}
                        className={`color-dot-btn ${paletteId === pal.id ? 'is-active' : ''}`}
                        style={{ backgroundColor: pal.light }}
                        onClick={() => setPaletteId(pal.id)}
                      />
                    ))}
                  </div>
                </div>
              </form>

              {/* Custom platforms list */}
              <section className="form-section">
                <div className="form-label">自定义平台（{customPlatforms.length}）</div>
                {customPlatforms.length === 0 ? (
                  <div className="manager-empty-note">
                    暂无自定义平台，可在上方添加你的私有云、团队平台或独立站分类。
                  </div>
                ) : (
                  <div className="manager-list">
                    {customPlatforms.map((plt) => {
                      const count = platformCounts[plt.id] ?? 0;
                      return (
                        <div
                          key={plt.id}
                          className="manager-row"
                          style={getPlatformVars(plt)}
                        >
                          <span className="platform-ov-icon-box is-sm">
                            <PlatformIcon iconKey={plt.iconKey} size={17} />
                          </span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 650, fontSize: '0.94rem' }}>{plt.name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                              {count} 个项目 · {plt.description}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn-destructive"
                            style={{ minHeight: 38, padding: '6px 12px', fontSize: '0.82rem' }}
                            onClick={() => onDeleteCustomPlatform(plt.id)}
                          >
                            <Trash2 size={14} />
                            <span>删除</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Builtin platforms reference */}
              <section className="form-section">
                <div className="form-label">内置主流平台</div>
                <div className="manager-list">
                  {BUILTIN_PLATFORMS.map((plt) => (
                    <div key={plt.id} className="manager-row" style={getPlatformVars(plt)}>
                      <span className="platform-ov-icon-box is-sm">
                        <PlatformIcon iconKey={plt.iconKey} size={17} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 650, fontSize: '0.94rem' }}>{plt.name}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                          {plt.description}
                        </div>
                      </div>
                      <span className="sidebar-count tabular-nums">
                        {platformCounts[plt.id] ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
