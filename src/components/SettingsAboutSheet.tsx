import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ClipboardCopy,
  ClipboardPaste,
  CloudOff,
  Download,
  HardDrive,
  Keyboard,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  APP_NAME_EN,
  APP_NAME_ZH,
  APP_TAGLINE,
  APP_VERSION,
  AppSettings,
  AppearanceMode,
  TextScale,
} from '../types/project';
import { formatRelativeDate } from '../utils/storage';

interface SettingsAboutSheetProps {
  open: boolean;
  settings: AppSettings;
  projectCount: number;
  platformCount: number;
  starredCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onCopyBackupJson: () => Promise<boolean>;
  onImportBackup: (
    jsonText: string,
    mode: 'merge' | 'replace'
  ) => { ok: boolean; message: string };
  onClose: () => void;
}

const APPEARANCES: { id: AppearanceMode; label: string; icon: React.ReactNode }[] = [
  { id: 'system', label: '跟随系统', icon: <Monitor size={16} /> },
  { id: 'light', label: '浅色瓷白', icon: <Sun size={16} /> },
  { id: 'dark', label: '深色石墨', icon: <Moon size={16} /> },
];

const TEXT_SCALES: { id: TextScale; label: string }[] = [
  { id: 'standard', label: '标准' },
  { id: 'large', label: '舒适偏大' },
  { id: 'xlarge', label: '超大无障碍' },
];

export const SettingsAboutSheet: React.FC<SettingsAboutSheetProps> = ({
  open,
  settings,
  projectCount,
  platformCount,
  starredCount,
  onUpdateSettings,
  onExportBackup,
  onCopyBackupJson,
  onImportBackup,
  onClose,
}) => {
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importNotice, setImportNotice] = useState('');
  const [pasteBoxOpen, setPasteBoxOpen] = useState(false);
  const [pasteDraft, setPasteDraft] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineCacheReady, setOfflineCacheReady] = useState<boolean>(false);
  const [refreshingCache, setRefreshingCache] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setImportNotice('');
    setPasteBoxOpen(false);
    setPasteDraft('');

    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          setOfflineCacheReady(keys.some((k) => k.startsWith('meowmemo-offline-')));
        })
        .catch(() => {});
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleRefreshOfflineCache = async () => {
    setRefreshingCache(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('./');
        if (reg) {
          await reg.update();
          if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        } else {
          await navigator.serviceWorker.register('./sw.js', {
            scope: './',
            updateViaCache: 'none',
          });
        }
      }
      try {
        const res = await fetch(`./manifest.json?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const remote = (await res.json()) as { version?: string };
          if (remote.version && remote.version !== APP_VERSION) {
            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(
                keys
                  .filter((k) => k.startsWith('meowmemo-offline-'))
                  .map((k) => caches.delete(k))
              );
            }
            window.dispatchEvent(new Event('meowmemo:flush'));
            setImportNotice(`检测到新版本 v${remote.version}，正在自动刷新…`);
            window.setTimeout(() => window.location.reload(), 300);
            return;
          }
        }
      } catch {
        // Offline — refresh local cache silently
      }

      if ('caches' in window) {
        const cache = await caches.open(`meowmemo-offline-v${APP_VERSION}`);
        await Promise.all(
          [
            './',
            './index.html',
            './manifest.json',
            './favicon.png',
            './assets/icon-192.png',
            './assets/meowmemo-icon.png',
          ].map((url) =>
            fetch(new Request(url, { cache: 'reload' }))
              .then((r) => (r.ok ? cache.put(url, r) : undefined))
              .catch(() => undefined)
          )
        );
        setOfflineCacheReady(true);
      }
      setImportNotice(`已是最新版本 v${APP_VERSION}，离线缓存已更新`);
    } catch {
      setImportNotice('本地存储已启用，部署在 HTTPS 站点后可完整离线使用');
    } finally {
      setRefreshingCache(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportBackup(String(reader.result), importMode);
      setImportNotice(res.message);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyBackup = async () => {
    const ok = await onCopyBackupJson();
    setImportNotice(
      ok
        ? '已复制项目库备份 JSON，可发给微信文件传输助手保存'
        : '复制失败，请使用「导出备份文件」'
    );
  };

  const handlePasteImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteDraft.trim()) return;
    const res = onImportBackup(pasteDraft, importMode);
    setImportNotice(res.message);
    if (res.ok) {
      setPasteDraft('');
      setPasteBoxOpen(false);
    }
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
            aria-labelledby="settings-sheet-title"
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
              <h2 id="settings-sheet-title" className="sheet-title">
                备份、离线与偏好设置
              </h2>
              <button
                type="button"
                className="btn-prominent"
                onClick={onClose}
                style={{ minHeight: 38, padding: '6px 16px', fontSize: '0.86rem' }}
              >
                <Check size={16} />
                <span>完成</span>
              </button>
            </div>

            <div className="sheet-body form-sheet-body">
              {/* Brand Summary Card */}
              <div className="settings-brand-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src="./assets/meowmemo-icon.png"
                    alt="MeowMemo 应用图标"
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 15,
                      boxShadow: 'var(--shadow-card-hover)',
                    }}
                  />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '1.1rem', color: 'var(--ink-primary)' }}>
                        {APP_NAME_EN} · {APP_NAME_ZH}
                      </strong>
                      <span className="version-pill tabular-nums">v{APP_VERSION}</span>
                    </div>
                    <div
                      className="tabular-nums"
                      style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 3 }}
                    >
                      {APP_TAGLINE} · {projectCount} 个项目 · {platformCount} 个平台 · {starredCount} 个常用
                    </div>
                  </div>
                </div>
              </div>

              {/* Offline Cache & JSON Backup */}
              <section
                aria-label="离线缓存与数据备份"
                style={{
                  padding: 16,
                  borderRadius: 'var(--radius-lg)',
                  background: 'var(--surface-content)',
                  border: '1px solid var(--border-strong)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <HardDrive size={18} style={{ color: 'var(--accent)' }} />
                    <strong style={{ fontSize: '0.96rem' }}>离线缓存与项目库备份</strong>
                  </div>

                  <span
                    className="status-pill"
                    style={{
                      background: offlineCacheReady
                        ? 'var(--signal-success-soft)'
                        : 'var(--surface-secondary)',
                      color: offlineCacheReady ? 'var(--signal-success)' : 'var(--ink-secondary)',
                    }}
                  >
                    {isOnline ? <Wifi size={14} /> : <CloudOff size={14} />}
                    <span>
                      {!isOnline
                        ? '当前离线 · 本地运行中'
                        : offlineCacheReady
                          ? `离线缓存已就绪 v${APP_VERSION}`
                          : '本地存储运行中'}
                    </span>
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '0.84rem',
                    color: 'var(--ink-secondary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <span>项目与自定义平台保存在本机浏览器，支持 JSON 一键迁移到其他设备。</span>
                  {settings.lastBackupAt && (
                    <span className="tabular-nums" style={{ color: 'var(--ink-tertiary)' }}>
                      上次备份：{formatRelativeDate(settings.lastBackupAt)}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-prominent"
                    style={{ minHeight: 42, padding: '8px 16px', fontSize: '0.88rem' }}
                    onClick={onExportBackup}
                  >
                    <Download size={16} />
                    <span>导出备份 (.json)</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 42, padding: '8px 16px', fontSize: '0.88rem' }}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={16} />
                    <span>导入备份文件</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 42, padding: '8px 14px', fontSize: '0.86rem' }}
                    onClick={handleCopyBackup}
                  >
                    <ClipboardCopy size={16} />
                    <span>复制备份文本</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 42, padding: '8px 14px', fontSize: '0.86rem' }}
                    onClick={() => setPasteBoxOpen((v) => !v)}
                  >
                    <ClipboardPaste size={16} />
                    <span>粘贴文本导入</span>
                  </button>

                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={refreshingCache}
                    style={{ minHeight: 42, padding: '8px 14px', fontSize: '0.86rem' }}
                    onClick={handleRefreshOfflineCache}
                  >
                    <RefreshCw size={15} />
                    <span>{refreshingCache ? '检查中…' : '检查更新 / 缓存'}</span>
                  </button>

                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    onChange={handleImportFile}
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>导入方式：</span>
                  <button
                    type="button"
                    className={`mode-chip ${importMode === 'merge' ? 'is-active' : ''}`}
                    onClick={() => setImportMode('merge')}
                  >
                    智能合并（保留现有）
                  </button>
                  <button
                    type="button"
                    className={`mode-chip ${importMode === 'replace' ? 'is-active' : ''}`}
                    onClick={() => setImportMode('replace')}
                  >
                    完整覆盖恢复
                  </button>
                </div>

                {pasteBoxOpen && (
                  <form
                    onSubmit={handlePasteImportSubmit}
                    style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <textarea
                      value={pasteDraft}
                      onChange={(e) => setPasteDraft(e.target.value)}
                      placeholder="粘贴之前复制的项目库备份 JSON 文本…"
                      rows={4}
                      aria-label="粘贴备份 JSON 文本"
                      className="form-textarea"
                      style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="submit"
                        className="btn-prominent"
                        style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.86rem' }}
                      >
                        <Check size={15} />
                        <span>确认导入</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.86rem' }}
                        onClick={() => setPasteBoxOpen(false)}
                      >
                        取消
                      </button>
                    </div>
                  </form>
                )}

                {importNotice && (
                  <div style={{ fontSize: '0.84rem', color: 'var(--accent)', fontWeight: 550 }}>
                    {importNotice}
                  </div>
                )}
              </section>

              {/* Appearance & Dynamic Type */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: 14,
                }}
              >
                <div className="settings-panel-box">
                  <div style={{ fontSize: '0.86rem', fontWeight: 650, marginBottom: 10 }}>
                    外观主题（默认跟随系统）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {APPEARANCES.map((a) => {
                      const active = settings.appearance === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onUpdateSettings({ appearance: a.id })}
                          aria-pressed={active}
                          className={`option-tile-btn ${active ? 'is-active' : ''}`}
                        >
                          {a.icon}
                          <span>{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="settings-panel-box">
                  <div style={{ fontSize: '0.86rem', fontWeight: 650, marginBottom: 10 }}>
                    动态字号缩放（Dynamic Type）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {TEXT_SCALES.map((s) => {
                      const active = settings.textScale === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onUpdateSettings({ textScale: s.id })}
                          aria-pressed={active}
                          className={`option-tile-btn ${active ? 'is-active' : ''}`}
                        >
                          <span>{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sound & Shortcuts */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: 14,
                }}
              >
                <div className="settings-panel-box">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {settings.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
                      <div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>操作轻音效</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                          保存、星标与复制链接时的轻柔提示音
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      aria-label="操作轻音效开关"
                      onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                      className="ios-switch"
                    >
                      <span className="ios-switch-thumb" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="settings-panel-box">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.88rem',
                      fontWeight: 650,
                      marginBottom: 10,
                    }}
                  >
                    <Keyboard size={16} />
                    <span>桌面快捷键</span>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr auto',
                      gap: '6px 12px',
                      fontSize: '0.82rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <span>聚焦搜索框</span>
                    <kbd className="kbd-hint">⌘/Ctrl + K</kbd>
                    <span>撤销最近删除</span>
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
