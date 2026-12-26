import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Download,
  Keyboard,
  Lock,
  Monitor,
  Moon,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APP_NAME_EN,
  APP_NAME_ZH,
  APP_TAGLINE,
  APP_VERSION,
  AppSettings,
  AppearanceMode,
  TextScale,
} from '../types/memo';
import { hashPasscode } from '../utils/storage';

interface SettingsAboutSheetProps {
  open: boolean;
  settings: AppSettings;
  noteCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
  onClose: () => void;
}

const APPEARANCES: { id: AppearanceMode; label: string; icon: React.ReactNode }[] = [
  { id: 'system', label: '跟随系统', icon: <Monitor size={14} /> },
  { id: 'light', label: '浅色米纸', icon: <Sun size={14} /> },
  { id: 'dark', label: '深色夜读', icon: <Moon size={14} /> },
];

const TEXT_SCALES: { id: TextScale; label: string }[] = [
  { id: 'standard', label: '标准' },
  { id: 'large', label: '舒适偏大' },
  { id: 'xlarge', label: '超大无障碍' },
];

export const SettingsAboutSheet: React.FC<SettingsAboutSheetProps> = ({
  open,
  settings,
  noteCount,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onClose,
}) => {
  const [pinDraft, setPinDraft] = useState('');
  const [pinNotice, setPinNotice] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setPinNotice('');
    setImportNotice('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.trim();
    if (cleaned.length < 4) {
      setPinNotice('请设置至少 4 位数字或字符作为私密口令');
      return;
    }
    const hashed = await hashPasscode(cleaned);
    onUpdateSettings({ passcodeHash: hashed });
    setPinDraft('');
    setPinNotice('私密口令已通过本地 SHA-256 摘要保存');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportBackup(String(reader.result));
      setImportNotice(res.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="sheet-modal is-wide liquid-glass-heavy"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-sheet-title"
            initial={{ opacity: 0, y: 32, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-grabber" aria-hidden="true" />
            <div className="sheet-header">
              <button type="button" className="glass-btn" onClick={onClose}>
                取消
              </button>
              <h2 id="settings-sheet-title" className="sheet-title">
                偏好设置与关于
              </h2>
              <button
                type="button"
                className="btn-prominent"
                onClick={onClose}
                style={{ minHeight: 32, padding: '6px 14px', fontSize: '0.82rem' }}
              >
                <Check size={14} />
                <span>完成</span>
              </button>
            </div>

            <div className="sheet-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Brand Muse Showcase Card (featuring illustrated icon + real tabby cat muse!) */}
              <div
                className="paper-surface paper-tone-cream paper-pattern-grid"
                style={{
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--border-subtle)',
                  padding: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src="./assets/meowmemo-icon.png"
                    alt="喵喵备忘应用图标"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 17,
                      boxShadow: 'var(--shadow-card-hover)',
                    }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong
                        style={{
                          fontSize: '1.18rem',
                          fontFamily: 'var(--font-display)',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {APP_NAME_ZH} {APP_NAME_EN}
                      </strong>
                      <span className="version-pill tabular-nums">v{APP_VERSION}</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {APP_TAGLINE} · 当前已珍藏 {noteCount} 页手帐
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>
                      遵循 Apple Human Interface Guidelines · 纯本地隐私存储
                    </div>
                  </div>
                </div>

                {/* Real Silver Tabby Cat Muse Portrait */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '6px 12px 6px 6px',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--surface-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <img
                    src="./assets/muse-cat.jpg"
                    alt="喵喵备忘的灵感小猫缪斯"
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '2px solid var(--accent-soft)',
                    }}
                  />
                  <div style={{ fontSize: '0.74rem', lineHeight: 1.35 }}>
                    <div style={{ fontWeight: 650, color: 'var(--ink-primary)' }}>首席灵感喵</div>
                    <div style={{ color: 'var(--ink-tertiary)' }}>蕾丝领结与温柔陪伴</div>
                  </div>
                </div>
              </div>

              {/* Appearance & Dynamic Text Size */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-content)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 650, marginBottom: 10 }}>
                    外观主题（默认跟随系统）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {APPEARANCES.map((a) => {
                      const active = settings.appearance === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onUpdateSettings({ appearance: a.id })}
                          aria-pressed={active}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 5,
                            padding: '9px 6px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'transparent',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.78rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {a.icon}
                          <span>{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-content)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.82rem', fontWeight: 650, marginBottom: 10 }}>
                    动态字号缩放（Dynamic Type）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {TEXT_SCALES.map((s) => {
                      const active = settings.textScale === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onUpdateSettings({ textScale: s.id })}
                          aria-pressed={active}
                          style={{
                            padding: '10px 6px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'transparent',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.78rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tactile Preferences */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-content)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                    {settings.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
                    <div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>铃铛与勾选轻音效</div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                        勾选待办、折角收藏与提醒到点时播放轻柔物理音效
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.soundEnabled}
                    onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                    className={settings.soundEnabled ? 'btn-prominent' : 'btn-secondary'}
                    style={{ minHeight: 30, padding: '4px 12px', fontSize: '0.78rem' }}
                  >
                    {settings.soundEnabled ? '已开启' : '已静音'}
                  </button>
                </div>

                <div style={{ height: 1, background: 'var(--border-subtle)' }} />

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>手帐纸页顶部线圈装订</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                      在编辑器纸张顶部呈现细腻的金属螺旋线圈装饰
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showCoilBinding}
                    onClick={() => onUpdateSettings({ showCoilBinding: !settings.showCoilBinding })}
                    className={settings.showCoilBinding ? 'btn-prominent' : 'btn-secondary'}
                    style={{ minHeight: 30, padding: '4px 12px', fontSize: '0.78rem' }}
                  >
                    {settings.showCoilBinding ? '显示' : '隐藏'}
                  </button>
                </div>
              </div>

              {/* Privacy Lock Passcode */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-content)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.86rem', fontWeight: 650, marginBottom: 6 }}>
                  <Lock size={15} style={{ color: 'var(--accent)' }} />
                  <span>私密锁口令 {settings.passcodeHash ? '（已启用）' : '（未设置）'}</span>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  为心事手帐设置本地口令，不会在明文中保存或上传至任何服务器。
                </p>
                <form onSubmit={handleSavePin} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value)}
                    placeholder={settings.passcodeHash ? '输入新口令以更换…' : '设置 4 位以上口令…'}
                    aria-label="设置私密锁口令"
                    style={{
                      flex: 1,
                      minWidth: 160,
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--surface-elevated)',
                      fontSize: '0.86rem',
                    }}
                  />
                  <button type="submit" className="btn-secondary">
                    保存口令
                  </button>
                  {settings.passcodeHash && (
                    <button
                      type="button"
                      className="btn-destructive"
                      onClick={() => {
                        onUpdateSettings({ passcodeHash: undefined });
                        setPinNotice('已清除私密口令');
                      }}
                    >
                      移除口令
                    </button>
                  )}
                </form>
                {pinNotice && (
                  <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 500 }}>
                    {pinNotice}
                  </div>
                )}
              </div>

              {/* Local Data Portability + Shortcuts */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-content)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: '0.84rem', fontWeight: 650, marginBottom: 8 }}>
                    本地数据备份与迁移
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary" onClick={onExportBackup}>
                      <Download size={14} />
                      <span>导出 JSON</span>
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
                      <Upload size={14} />
                      <span>恢复备份</span>
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="application/json"
                      style={{ display: 'none' }}
                      onChange={handleImportFile}
                    />
                  </div>
                  {importNotice && (
                    <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--accent)' }}>
                      {importNotice}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--surface-content)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 650, marginBottom: 8 }}>
                    <Keyboard size={15} />
                    <span>桌面快捷键</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '5px 12px', fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <span>全局搜索面板</span>
                    <kbd className="kbd-hint">⌘/Ctrl + K</kbd>
                    <span>撤销最近更改</span>
                    <kbd className="kbd-hint">⌘/Ctrl + Z</kbd>
                    <span>收起 / 展开侧栏</span>
                    <kbd className="kbd-hint">⌘/Ctrl + \</kbd>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
