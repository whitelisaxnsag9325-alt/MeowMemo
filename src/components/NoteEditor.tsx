import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Copy,
  ImagePlus,
  Lock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Palette,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  FontStyle,
  MOOD_META,
  MoodId,
  Note,
  PAPER_PATTERN_META,
  PAPER_TONE_META,
  PaperPattern,
  PaperTone,
} from '../types/memo';
import { formatRelativeDate, formatReminderTime, generateId, hashPasscode } from '../utils/storage';
import {
  CatMoodStamp,
  CoilBindingRings,
  FoldedCornerToggle,
  GoldenBellIcon,
  PaperclipOrnament,
} from './icons/MeowArtwork';

interface NoteEditorProps {
  note: Note | null;
  isDraft?: boolean;
  focusMode: boolean;
  showCoilBinding: boolean;
  hasPasscode: boolean;
  passcodeHash?: string;
  unlockedNoteIds: Set<string>;
  mobileHidden: boolean;
  onUnlockNote: (noteId: string) => void;
  onRequestSetPasscode: () => void;
  onMobileBack: () => void;
  onConfirmCreateDraft?: () => void;
  onCancelDraft?: () => void;
  onToggleFocusMode: () => void;
  onUpdateNote: (noteId: string, patch: Partial<Note>, recordUndo?: boolean) => void;
  onToggleFold: (noteId: string) => void;
  onOpenReminder: (noteId: string) => void;
  onOpenExport: (noteId: string) => void;
  onDuplicateNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onRestoreNote: (noteId: string) => void;
  onPermanentDeleteNote: (noteId: string) => void;
  onCreateNote: () => void;
  onNotify: (msg: string) => void;
}

const TONES: PaperTone[] = ['cream', 'butter', 'sakura', 'sage', 'mist'];
const PATTERNS: PaperPattern[] = ['plain', 'dot', 'grid', 'ruled'];
const MOODS: MoodId[] = ['cozy', 'joy', 'focus', 'dreamy', 'grateful', 'blue'];
const FONTS: { id: FontStyle; label: string }[] = [
  { id: 'sans', label: '清晰无衬线' },
  { id: 'serif', label: '雅致手帐衬线' },
  { id: 'mono', label: '等宽打字机' },
];

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  isDraft = false,
  focusMode,
  showCoilBinding,
  hasPasscode,
  passcodeHash,
  unlockedNoteIds,
  mobileHidden,
  onUnlockNote,
  onRequestSetPasscode,
  onMobileBack,
  onConfirmCreateDraft,
  onCancelDraft,
  onToggleFocusMode,
  onUpdateNote,
  onToggleFold,
  onOpenReminder,
  onOpenExport,
  onDuplicateNote,
  onTrashNote,
  onRestoreNote,
  onPermanentDeleteNote,
  onCreateNote,
  onNotify,
}) => {
  const [paperPopoverOpen, setPaperPopoverOpen] = useState(false);
  const [morePopoverOpen, setMorePopoverOpen] = useState(false);
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [copiedText, setCopiedText] = useState(false);
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const popoverWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(e.target as Node)) {
        setPaperPopoverOpen(false);
        setMorePopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaperPopoverOpen(false);
        setMorePopoverOpen(false);
        setMoodPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(210, el.scrollHeight + 12)}px`;
  }, [note?.id, note?.content]);

  useEffect(() => {
    setPinAttempt('');
    setPinError('');
    setMoodPickerOpen(false);
    setCopiedText(false);
  }, [note?.id]);

  if (!note) {
    return (
      <main
        id="main-editor"
        className={`editor-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
        aria-label="备忘编辑区"
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 36,
            textAlign: 'center',
            gap: 16,
          }}
        >
          <img
            src="./assets/icon-192.png"
            alt="喵喵备忘"
            style={{
              width: 76,
              height: 76,
              borderRadius: 21,
              boxShadow: 'var(--shadow-card-hover)',
            }}
          />
          <button type="button" className="btn-prominent" onClick={onCreateNote}>
            <Plus size={18} strokeWidth={2.3} />
            <span>新建备忘</span>
          </button>
        </div>
      </main>
    );
  }

  const isTrashed = Boolean(note.trashedAt);
  const isLockedGate = Boolean(note.locked && !unlockedNoteIds.has(note.id));
  const hasDraftContent = Boolean(
    note.title.trim() || note.content.trim() || (note.images && note.images.length > 0)
  );
  const reminderInfo =
    note.reminder && !note.reminder.completed ? formatReminderTime(note.reminder.dueAt) : null;

  const handleCopyForWeChat = async () => {
    const parts: string[] = [];
    if (note.title.trim()) parts.push(note.title.trim());
    if (note.content.trim()) parts.push(note.content.trim());
    const plain = parts.join('\n\n');
    try {
      await navigator.clipboard.writeText(plain || '（空白备忘）');
      setCopiedText(true);
      onNotify('已复制纯文本');
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      onNotify('当前环境限制自动复制，请手动选中复制');
    }
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = tagDraft.replace(/^#/, '').trim();
      if (!cleaned) return;
      if (!note.tags.includes(cleaned)) {
        onUpdateNote(note.id, { tags: [...note.tags, cleaned] });
      }
      setTagDraft('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    onUpdateNote(note.id, { tags: note.tags.filter((t) => t !== tag) });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        onUpdateNote(note.id, {
          images: [
            ...(note.images ?? []),
            { id: generateId('img'), dataUrl, caption: file.name.replace(/\.[^.]+$/, '') },
          ],
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeHash) {
      onUnlockNote(note.id);
      return;
    }
    const hashed = await hashPasscode(pinAttempt.trim());
    if (hashed === passcodeHash) {
      setPinError('');
      setPinAttempt('');
      onUnlockNote(note.id);
    } else {
      setPinError('私密口令不正确，请再试一次');
    }
  };

  const handleToggleLock = () => {
    setMorePopoverOpen(false);
    if (!note.locked && !hasPasscode) {
      onRequestSetPasscode();
      return;
    }
    onUpdateNote(note.id, { locked: !note.locked });
    if (!note.locked) onUnlockNote(note.id);
  };

  return (
    <main
      id="main-editor"
      className={`editor-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
      aria-label="备忘编辑区"
    >
      {/* ONE Single Clean Liquid Glass Toolbar — Draft Confirm Flow (✓) OR Saved Editor */}
      <div className="scroll-edge-top" ref={popoverWrapRef}>
        <div className="editor-toolbar-wrap liquid-glass">
          <div className="toolbar-group">
            {isDraft ? (
              <button
                type="button"
                className="glass-btn"
                onClick={onCancelDraft}
                aria-label="取消新建"
              >
                <X size={19} strokeWidth={2.1} />
                <span>取消</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="glass-btn mobile-only-back"
                  onClick={onMobileBack}
                  aria-label="返回列表"
                  style={{ display: 'none' }}
                >
                  <ArrowLeft size={20} strokeWidth={2} />
                  <span>返回</span>
                </button>

                <button
                  type="button"
                  className="glass-btn desktop-only-btn"
                  onClick={onToggleFocusMode}
                  aria-pressed={focusMode}
                  title={focusMode ? '恢复完整视图' : '专注书写'}
                >
                  {focusMode ? <Minimize2 size={18} strokeWidth={1.9} /> : <Maximize2 size={18} strokeWidth={1.9} />}
                  <span className="toolbar-label-desktop">{focusMode ? '退出专注' : '专注'}</span>
                </button>

                {isTrashed && (
                  <button
                    type="button"
                    className="btn-prominent"
                    onClick={() => onRestoreNote(note.id)}
                    style={{ minHeight: 40, padding: '6px 16px', fontSize: '0.88rem' }}
                  >
                    <RotateCcw size={16} />
                    <span>恢复此页</span>
                  </button>
                )}
              </>
            )}
          </div>

          {isDraft && (
            <span
              className="toolbar-label-desktop"
              style={{ fontSize: '0.9rem', fontWeight: 650, color: 'var(--ink-secondary)' }}
            >
              新建备忘草稿
            </span>
          )}

          <div className="toolbar-group" style={{ position: 'relative' }}>
            {!isTrashed && !isLockedGate && (
              <>
                <button
                  type="button"
                  className={`glass-btn ${reminderInfo ? 'is-active' : ''}`}
                  onClick={() => onOpenReminder(note.id)}
                  style={reminderInfo ? { color: 'var(--signal-bell)' } : undefined}
                  aria-label="设定提醒"
                >
                  <GoldenBellIcon
                    size={18}
                    filled={Boolean(reminderInfo)}
                    ringing={Boolean(reminderInfo?.soon || reminderInfo?.overdue)}
                  />
                  <span className="toolbar-label-desktop tabular-nums">
                    {reminderInfo ? reminderInfo.text : '提醒'}
                  </span>
                </button>

                {!isDraft && (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={handleCopyForWeChat}
                    aria-label="一键复制纯文本"
                  >
                    {copiedText ? (
                      <ClipboardCheck size={18} style={{ color: 'var(--signal-success)' }} />
                    ) : (
                      <Copy size={18} strokeWidth={1.9} />
                    )}
                    <span className="toolbar-label-desktop">{copiedText ? '已复制' : '复制'}</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`glass-btn ${paperPopoverOpen ? 'is-active' : ''}`}
                  onClick={() => {
                    setPaperPopoverOpen((v) => !v);
                    setMorePopoverOpen(false);
                  }}
                  aria-expanded={paperPopoverOpen}
                  aria-label="切换纸张风格"
                >
                  <Palette size={18} strokeWidth={1.9} />
                  <span className="toolbar-label-desktop">纸张</span>
                </button>

                {isDraft ? (
                  <button
                    type="button"
                    className="btn-prominent"
                    disabled={!hasDraftContent}
                    onClick={onConfirmCreateDraft}
                    aria-label="确认新建备忘"
                    title={hasDraftContent ? '确认新建备忘' : '请输入标题、内容或选择模板后再确认'}
                    style={{
                      minHeight: 40,
                      minWidth: 44,
                      padding: '8px 15px',
                      opacity: hasDraftContent ? 1 : 0.45,
                    }}
                  >
                    <Check size={20} strokeWidth={2.6} />
                    <span className="toolbar-label-desktop">确认新建</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="glass-btn"
                      onClick={() => onOpenExport(note.id)}
                      aria-label="导出手帐画报或分享"
                    >
                      <Share2 size={18} strokeWidth={1.9} />
                      <span className="toolbar-label-desktop">分享</span>
                    </button>

                    <button
                      type="button"
                      className={`glass-btn ${morePopoverOpen ? 'is-active' : ''}`}
                      onClick={() => {
                        setMorePopoverOpen((v) => !v);
                        setPaperPopoverOpen(false);
                      }}
                      aria-expanded={morePopoverOpen}
                      aria-label="更多操作"
                      title="更多操作"
                    >
                      <MoreHorizontal size={20} strokeWidth={1.9} />
                    </button>
                  </>
                )}
              </>
            )}

            {isTrashed && (
              <button
                type="button"
                className="btn-destructive"
                onClick={() => onPermanentDeleteNote(note.id)}
                style={{ minHeight: 40, padding: '6px 14px', fontSize: '0.88rem' }}
              >
                <Trash2 size={16} />
                <span>永久删除</span>
              </button>
            )}

            {/* Paper & Font Popover */}
            <AnimatePresence>
              {paperPopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                  className="popover-panel liquid-glass-heavy"
                  role="dialog"
                  aria-label="纸张与字体设置"
                >
                  <div style={{ fontSize: '0.84rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 10 }}>
                    选择纸色
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                    {TONES.map((tone) => {
                      const active = note.paperTone === tone;
                      const meta = PAPER_TONE_META[tone];
                      return (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => onUpdateNote(note.id, { paperTone: tone })}
                          title={meta.label}
                          aria-label={`选择纸色：${meta.label}`}
                          aria-pressed={active}
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            background: meta.swatchLight,
                            border: active
                              ? '2.5px solid var(--accent)'
                              : '1.5px solid var(--border-strong)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#3A2B24',
                          }}
                        >
                          {active && <Check size={16} strokeWidth={2.6} />}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: '0.84rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    纸面底纹
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
                    {PATTERNS.map((pat) => {
                      const active = note.paperPattern === pat;
                      return (
                        <button
                          key={pat}
                          type="button"
                          onClick={() => onUpdateNote(note.id, { paperPattern: pat })}
                          aria-pressed={active}
                          style={{
                            minHeight: 40,
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.86rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {PAPER_PATTERN_META[pat].label}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: '0.84rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    书写字体
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {FONTS.map((f) => {
                      const active = note.fontStyle === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateNote(note.id, { fontStyle: f.id })}
                          aria-pressed={active}
                          style={{
                            minHeight: 40,
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.88rem',
                            fontWeight: active ? 650 : 500,
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span>{f.label}</span>
                          {active && <Check size={16} />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* More Actions Menu */}
            <AnimatePresence>
              {morePopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
                  className="popover-panel liquid-glass-heavy"
                  style={{ minWidth: 224, padding: 10 }}
                  role="menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-nav-item"
                    onClick={() => {
                      onToggleFold(note.id);
                      setMorePopoverOpen(false);
                    }}
                  >
                    <Check size={17} />
                    <span>{note.folded ? '取消折角置顶' : '折角置顶收藏'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-nav-item"
                    onClick={handleToggleLock}
                  >
                    {note.locked ? <Unlock size={17} /> : <Lock size={17} />}
                    <span>{note.locked ? '解除私密锁' : '加私密锁保护'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-nav-item"
                    onClick={() => {
                      onDuplicateNote(note.id);
                      setMorePopoverOpen(false);
                    }}
                  >
                    <Copy size={17} />
                    <span>复制为新的一页</span>
                  </button>
                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '8px 6px' }} />
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-nav-item"
                    style={{ color: 'var(--signal-danger)' }}
                    onClick={() => {
                      onTrashNote(note.id);
                      setMorePopoverOpen(false);
                    }}
                  >
                    <Trash2 size={17} />
                    <span>移入废纸篓</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Spacious Opaque Stationery Canvas (Zero JS spring jitter on open) */}
      <div className="editor-scroll">
        <div
          className={`editor-paper-sheet paper-surface paper-tone-${note.paperTone} paper-pattern-${note.paperPattern} editor-font-${note.fontStyle} ${
            showCoilBinding ? 'has-coil' : ''
          }`}
        >
          {showCoilBinding && <CoilBindingRings />}

          {!isTrashed && (
            <FoldedCornerToggle
              folded={note.folded}
              onToggle={() => onToggleFold(note.id)}
            />
          )}

          {isLockedGate ? (
            <div
              style={{
                padding: '76px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 20,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Lock size={28} strokeWidth={1.85} />
              </div>
              <h2 style={{ margin: 0, fontSize: '1.3rem' }}>{note.title || '私密手帐'}</h2>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                此页内容已开启私密保护，输入口令即可展开。
              </p>
              <form
                onSubmit={handleUnlockSubmit}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}
              >
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pinAttempt}
                  onChange={(e) => setPinAttempt(e.target.value)}
                  placeholder="输入私密口令"
                  aria-label="输入私密口令"
                  autoFocus
                  style={{
                    width: 200,
                    minHeight: 46,
                    textAlign: 'center',
                    letterSpacing: '0.25em',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px solid var(--border-strong)',
                    background: 'var(--surface-elevated)',
                    fontSize: '1.05rem',
                  }}
                />
                {pinError && (
                  <span style={{ color: 'var(--signal-danger)', fontSize: '0.86rem', fontWeight: 550 }}>
                    {pinError}
                  </span>
                )}
                <button type="submit" className="btn-prominent">
                  <Unlock size={17} />
                  <span>解锁这一页</span>
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Quiet Single-Line Metadata (Zero category selector) */}
              <div className="editor-meta-ribbon">
                <span className="tabular-nums">{formatRelativeDate(note.updatedAt)}</span>

                {note.locked && (
                  <span className="card-meta-pill" style={{ color: 'var(--accent)' }}>
                    <Lock size={13} />
                    <span>已上锁</span>
                  </span>
                )}
              </div>

              {/* Clean Title Input (Zero preset title or template boilerplate) */}
              <input
                type="text"
                className="editor-title-input"
                value={note.title}
                readOnly={isTrashed}
                onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
                placeholder="标题"
                aria-label="备忘标题"
              />

              {/* Direct, Clean Writing Surface */}
              <textarea
                ref={textareaRef}
                className="editor-body-textarea"
                readOnly={isTrashed}
                value={note.content}
                onChange={(e) => onUpdateNote(note.id, { content: e.target.value })}
                placeholder="写点什么…"
                aria-label="备忘正文"
              />

              {/* Attached Photos */}
              {note.images && note.images.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: 16,
                    marginTop: 18,
                  }}
                >
                  {note.images.map((img) => (
                    <figure
                      key={img.id}
                      style={{
                        margin: 0,
                        padding: '8px 8px 12px',
                        background: 'var(--surface-elevated)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-subtle)',
                        boxShadow: 'var(--shadow-card)',
                        position: 'relative',
                      }}
                    >
                      <span style={{ position: 'absolute', top: -8, right: 12, transform: 'rotate(12deg)' }}>
                        <PaperclipOrnament size={20} />
                      </span>
                      <img
                        src={img.dataUrl}
                        alt={img.caption || '手帐贴图'}
                        style={{
                          width: '100%',
                          height: 168,
                          objectFit: 'cover',
                          borderRadius: 'var(--radius-sm)',
                          display: 'block',
                        }}
                      />
                      {!isTrashed && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateNote(note.id, {
                              images: (note.images ?? []).filter((im) => im.id !== img.id),
                            })
                          }
                          aria-label="移除照片"
                          style={{
                            position: 'absolute',
                            top: 14,
                            left: 14,
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(24,18,15,0.72)',
                            color: '#fff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </figure>
                  ))}
                </div>
              )}

              {/* Quiet Bottom Accessories Row: Photo, Mood Stamp, Tags */}
              {!isTrashed && (
                <div className="editor-bottom-bar">
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.86rem' }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus size={16} />
                    <span>贴图</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleImageUpload}
                  />

                  <div style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ minHeight: 38, padding: '6px 14px', fontSize: '0.86rem' }}
                      onClick={() => setMoodPickerOpen((v) => !v)}
                      aria-expanded={moodPickerOpen}
                    >
                      {note.mood ? (
                        <CatMoodStamp mood={note.mood} size={20} showLabel />
                      ) : (
                        <span>心情印章</span>
                      )}
                    </button>

                    <AnimatePresence>
                      {moodPickerOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.96 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className="liquid-glass-heavy"
                          style={{
                            position: 'absolute',
                            bottom: 'calc(100% + 10px)',
                            left: 0,
                            zIndex: 40,
                            padding: 12,
                            borderRadius: 'var(--radius-lg)',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, minmax(88px, 1fr))',
                            gap: 8,
                          }}
                        >
                          {MOODS.map((m) => {
                            const active = note.mood === m;
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => {
                                  onUpdateNote(note.id, { mood: active ? undefined : m });
                                  setMoodPickerOpen(false);
                                }}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  gap: 5,
                                  padding: '10px 8px',
                                  borderRadius: 'var(--radius-sm)',
                                  border: active
                                    ? '1.5px solid var(--accent)'
                                    : '1px solid var(--border-subtle)',
                                  background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                                  cursor: 'pointer',
                                }}
                              >
                                <CatMoodStamp mood={m} size={28} />
                                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                                  {MOOD_META[m].label}
                                </span>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {note.tags.map((tag) => (
                    <span key={tag} className="note-tag-pill">
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`移除标签 ${tag}`}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}

                  <input
                    type="text"
                    className="tag-add-input"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder="+ 标签…"
                    aria-label="添加新标签并按回车确认"
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 767px) {
          .mobile-only-back { display: inline-flex !important; padding: 8px 10px !important; }
          .desktop-only-btn { display: none !important; }
          .editor-toolbar-wrap { padding: 5px 7px !important; gap: 2px !important; }
          .editor-toolbar-wrap .toolbar-group { gap: 2px !important; }
          .editor-toolbar-wrap .glass-btn { padding: 6px !important; }
        }
      `}</style>
    </main>
  );
};
