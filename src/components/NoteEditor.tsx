import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Check,
  Code,
  Copy,
  Eye,
  Heading2,
  Highlighter,
  ImagePlus,
  Italic,
  ListChecks,
  Lock,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Palette,
  PenLine,
  Plus,
  Quote,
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
  Notebook,
  Note,
  PAPER_PATTERN_META,
  PAPER_TONE_META,
  PaperPattern,
  PaperTone,
} from '../types/memo';
import { formatRelativeDate, formatReminderTime, generateId, hashPasscode } from '../utils/storage';
import { SafeMarkdownView } from '../utils/markdown';
import {
  CatMoodStamp,
  CheckProgressRing,
  CoilBindingRings,
  FoldedCornerToggle,
  GoldenBellIcon,
  PaperclipOrnament,
} from './icons/MeowArtwork';

interface NoteEditorProps {
  note: Note | null;
  notebooks: Notebook[];
  focusMode: boolean;
  showCoilBinding: boolean;
  hasPasscode: boolean;
  passcodeHash?: string;
  unlockedNoteIds: Set<string>;
  mobileHidden: boolean;
  onUnlockNote: (noteId: string) => void;
  onRequestSetPasscode: () => void;
  onMobileBack: () => void;
  onToggleFocusMode: () => void;
  onUpdateNote: (noteId: string, patch: Partial<Note>, recordUndo?: boolean) => void;
  onToggleFold: (noteId: string) => void;
  onToggleCheckItem: (noteId: string, itemId: string) => void;
  onOpenReminder: (noteId: string) => void;
  onOpenExport: (noteId: string) => void;
  onDuplicateNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onRestoreNote: (noteId: string) => void;
  onPermanentDeleteNote: (noteId: string) => void;
  onCreateNote: () => void;
}

const TONES: PaperTone[] = ['cream', 'butter', 'sakura', 'sage', 'mist'];
const PATTERNS: PaperPattern[] = ['grid', 'dot', 'ruled', 'plain'];
const MOODS: MoodId[] = ['cozy', 'joy', 'focus', 'dreamy', 'grateful', 'blue'];
const FONTS: { id: FontStyle; label: string }[] = [
  { id: 'sans', label: '清晰无衬线' },
  { id: 'serif', label: '手帐雅衬线' },
  { id: 'mono', label: '等宽打字机' },
];

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  notebooks,
  focusMode,
  showCoilBinding,
  hasPasscode,
  passcodeHash,
  unlockedNoteIds,
  mobileHidden,
  onUnlockNote,
  onRequestSetPasscode,
  onMobileBack,
  onToggleFocusMode,
  onUpdateNote,
  onToggleFold,
  onToggleCheckItem,
  onOpenReminder,
  onOpenExport,
  onDuplicateNote,
  onTrashNote,
  onRestoreNote,
  onPermanentDeleteNote,
  onCreateNote,
}) => {
  const [previewMode, setPreviewMode] = useState(false);
  const [paperPopoverOpen, setPaperPopoverOpen] = useState(false);
  const [morePopoverOpen, setMorePopoverOpen] = useState(false);
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [newCheckText, setNewCheckText] = useState('');
  const [pinAttempt, setPinAttempt] = useState('');
  const [pinError, setPinError] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const popoverWrapRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click or Escape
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

  // Auto-grow textarea height smoothly without scroll traps
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(220, el.scrollHeight + 12)}px`;
  }, [note?.id, note?.content, previewMode]);

  // Reset PIN prompt when switching notes
  useEffect(() => {
    setPinAttempt('');
    setPinError('');
    setMoodPickerOpen(false);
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
            padding: 32,
            textAlign: 'center',
            gap: 14,
          }}
        >
          <img
            src="./assets/icon-192.png"
            alt="喵喵备忘"
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              boxShadow: 'var(--shadow-card-hover)',
            }}
          />
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontSize: '1.35rem',
              color: 'var(--ink-primary)',
            }}
          >
            挑一页手帐继续书写，或开启崭新一页
          </h2>
          <p style={{ margin: 0, maxWidth: 320, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            所有文字、待办清单与提醒均安全保存在本地浏览器中，离线亦可随时查阅。
          </p>
          <button type="button" className="btn-prominent" onClick={onCreateNote}>
            <Plus size={16} strokeWidth={2.2} />
            <span>新建一页备忘</span>
          </button>
        </div>
      </main>
    );
  }

  const isTrashed = Boolean(note.trashedAt);
  const isLockedGate = Boolean(note.locked && !unlockedNoteIds.has(note.id));
  const doneCount = note.checklist.filter((c) => c.done).length;
  const totalCount = note.checklist.length;
  const charCount = (note.title + note.content).replace(/\s/g, '').length;
  const reminderInfo =
    note.reminder && !note.reminder.completed ? formatReminderTime(note.reminder.dueAt) : null;

  const insertFormat = (prefix: string, suffix = '', placeholder = '文字') => {
    const el = textareaRef.current;
    if (!el) {
      onUpdateNote(note.id, { content: `${note.content}\n${prefix}${placeholder}${suffix}` });
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = note.content.slice(start, end) || placeholder;
    const next =
      note.content.slice(0, start) + prefix + selected + suffix + note.content.slice(end);
    onUpdateNote(note.id, { content: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const handleAddChecklistItem = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = newCheckText.trim();
    if (!text) return;
    onUpdateNote(note.id, {
      checklist: [
        ...note.checklist,
        { id: generateId('chk'), text, done: false, createdAt: Date.now() },
      ],
    });
    setNewCheckText('');
  };

  const handleUpdateCheckText = (itemId: string, text: string) => {
    onUpdateNote(note.id, {
      checklist: note.checklist.map((item) => (item.id === itemId ? { ...item, text } : item)),
    });
  };

  const handleRemoveCheckItem = (itemId: string) => {
    onUpdateNote(
      note.id,
      { checklist: note.checklist.filter((item) => item.id !== itemId) },
      true
    );
  };

  const handleMoveCheckItem = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= note.checklist.length) return;
    const copy = [...note.checklist];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    onUpdateNote(note.id, { checklist: copy });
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
        // Resize gently to keep localStorage fast & lightweight
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        onUpdateNote(note.id, {
          images: [...(note.images ?? []), { id: generateId('img'), dataUrl, caption: file.name.replace(/\.[^.]+$/, '') }],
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
    if (!note.locked) {
      // Keep unlocked in current session so user doesn't get locked out mid-edit
      onUnlockNote(note.id);
    }
  };

  return (
    <main
      id="main-editor"
      className={`editor-pane ${mobileHidden ? 'mobile-hidden' : ''}`}
      aria-label="备忘编辑区"
    >
      {/* Floating Liquid Glass Toolbar (3 logical groups per toolbars.md) */}
      <div className="scroll-edge-top" ref={popoverWrapRef}>
        <div className="editor-toolbar-wrap liquid-glass">
          {/* Leading Group: Navigation / Focus */}
          <div className="toolbar-group">
            <button
              type="button"
              className="glass-btn mobile-only-back"
              onClick={onMobileBack}
              aria-label="返回列表"
              style={{ display: 'none' }}
            >
              <ArrowLeft size={18} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="glass-btn"
              onClick={onToggleFocusMode}
              aria-pressed={focusMode}
              title={focusMode ? '退出专注书写' : '专注书写模式'}
              aria-label={focusMode ? '退出专注书写' : '专注书写模式'}
            >
              {focusMode ? <Minimize2 size={16} strokeWidth={1.9} /> : <Maximize2 size={16} strokeWidth={1.9} />}
            </button>
            {isTrashed && (
              <button
                type="button"
                className="btn-prominent"
                onClick={() => onRestoreNote(note.id)}
                style={{ minHeight: 30, padding: '4px 12px', fontSize: '0.8rem' }}
              >
                <RotateCcw size={14} />
                <span>恢复此页</span>
              </button>
            )}
          </div>

          {/* Center Group: Quiet Status */}
          <div
            className="tabular-nums"
            style={{
              fontSize: '0.78rem',
              color: 'var(--ink-tertiary)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <span>已自动保存</span>
            <span aria-hidden="true">·</span>
            <span>{charCount} 字</span>
          </div>

          {/* Trailing Group: Core Contextual Actions */}
          <div className="toolbar-group" style={{ position: 'relative' }}>
            {!isTrashed && !isLockedGate && (
              <>
                <button
                  type="button"
                  className={`glass-btn ${previewMode ? 'is-active' : ''}`}
                  onClick={() => setPreviewMode((v) => !v)}
                  aria-pressed={previewMode}
                  title={previewMode ? '切回编辑模式' : '切换雅致阅读预览'}
                  aria-label={previewMode ? '切回编辑模式' : '切换雅致阅读预览'}
                >
                  {previewMode ? <PenLine size={16} strokeWidth={1.9} /> : <Eye size={16} strokeWidth={1.9} />}
                </button>

                <button
                  type="button"
                  className={`glass-btn ${paperPopoverOpen ? 'is-active' : ''}`}
                  onClick={() => {
                    setPaperPopoverOpen((v) => !v);
                    setMorePopoverOpen(false);
                  }}
                  aria-expanded={paperPopoverOpen}
                  title="纸张颜色、底纹与字体"
                  aria-label="纸张颜色、底纹与字体"
                >
                  <Palette size={16} strokeWidth={1.9} />
                </button>

                <button
                  type="button"
                  className={`glass-btn ${reminderInfo ? 'is-active' : ''}`}
                  onClick={() => onOpenReminder(note.id)}
                  title={reminderInfo ? `提醒：${reminderInfo.text}` : '设定铃铛提醒'}
                  aria-label="设定铃铛提醒"
                  style={reminderInfo ? { color: 'var(--signal-bell)' } : undefined}
                >
                  <GoldenBellIcon
                    size={17}
                    filled={Boolean(reminderInfo)}
                    ringing={Boolean(reminderInfo?.soon || reminderInfo?.overdue)}
                  />
                </button>

                <button
                  type="button"
                  className="glass-btn"
                  onClick={() => onOpenExport(note.id)}
                  title="导出手帐画报 / Markdown"
                  aria-label="导出手帐画报或分享"
                >
                  <Share2 size={16} strokeWidth={1.9} />
                </button>

                <button
                  type="button"
                  className={`glass-btn ${morePopoverOpen ? 'is-active' : ''}`}
                  onClick={() => {
                    setMorePopoverOpen((v) => !v);
                    setPaperPopoverOpen(false);
                  }}
                  aria-expanded={morePopoverOpen}
                  title="更多操作"
                  aria-label="更多操作"
                >
                  <MoreHorizontal size={17} strokeWidth={1.9} />
                </button>
              </>
            )}

            {isTrashed && (
              <button
                type="button"
                className="btn-destructive"
                onClick={() => onPermanentDeleteNote(note.id)}
                style={{ minHeight: 30, padding: '4px 11px', fontSize: '0.8rem' }}
              >
                <Trash2 size={14} />
                <span>永久删除</span>
              </button>
            )}

            {/* Paper & Typography Inspector Popover */}
            <AnimatePresence>
              {paperPopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="popover-panel liquid-glass-heavy"
                  role="dialog"
                  aria-label="纸张与字体设置"
                >
                  <div style={{ fontSize: '0.78rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    手帐纸色
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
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
                            width: 34,
                            height: 34,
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
                            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.06)',
                          }}
                        >
                          {active && <Check size={14} strokeWidth={2.5} />}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: '0.78rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    纸面底纹
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 14 }}>
                    {PATTERNS.map((pat) => {
                      const active = note.paperPattern === pat;
                      return (
                        <button
                          key={pat}
                          type="button"
                          onClick={() => onUpdateNote(note.id, { paperPattern: pat })}
                          aria-pressed={active}
                          style={{
                            padding: '7px 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.8rem',
                            fontWeight: active ? 600 : 500,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          {PAPER_PATTERN_META[pat].label}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ fontSize: '0.78rem', fontWeight: 650, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                    书写字体
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {FONTS.map((f) => {
                      const active = note.fontStyle === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateNote(note.id, { fontStyle: f.id })}
                          aria-pressed={active}
                          style={{
                            padding: '6px 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: active
                              ? '1.5px solid var(--accent)'
                              : '1px solid var(--border-subtle)',
                            background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                            color: active ? 'var(--accent)' : 'var(--ink-primary)',
                            fontSize: '0.82rem',
                            fontWeight: active ? 600 : 500,
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span>{f.label}</span>
                          {active && <Check size={14} />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* More Actions Overflow Popover */}
            <AnimatePresence>
              {morePopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="popover-panel liquid-glass-heavy"
                  style={{ minWidth: 204, padding: 8 }}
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
                    <Check size={15} />
                    <span>{note.folded ? '取消折角收藏' : '折角置顶收藏'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="sidebar-nav-item"
                    onClick={handleToggleLock}
                  >
                    {note.locked ? <Unlock size={15} /> : <Lock size={15} />}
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
                    <Copy size={15} />
                    <span>创建副本</span>
                  </button>
                  <div style={{ height: 1, background: 'var(--border-subtle)', margin: '6px 4px' }} />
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
                    <Trash2 size={15} />
                    <span>移入废纸篓</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Scrollable Opaque Artisanal Paper Canvas */}
      <div className="editor-scroll">
        <motion.div
          key={note.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className={`editor-paper-sheet paper-surface paper-tone-${note.paperTone} paper-pattern-${note.paperPattern} editor-font-${note.fontStyle} ${
            showCoilBinding ? 'has-coil' : ''
          }`}
        >
          {/* Coil Spiral Binding Rings echoing app.jpg */}
          {showCoilBinding && <CoilBindingRings />}

          {/* Interactive Folded Cat-Ear Corner on Paper Sheet */}
          {!isTrashed && (
            <FoldedCornerToggle
              folded={note.folded}
              onToggle={() => onToggleFold(note.id)}
            />
          )}

          {isLockedGate ? (
            /* Privacy Lock Gate */
            <div
              style={{
                padding: '72px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 18,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Lock size={26} strokeWidth={1.85} />
              </div>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{note.title || '私密手帐'}</h2>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                此页内容已上锁保护，输入 4 位私密口令即可展开阅读。
              </p>
              <form
                onSubmit={handleUnlockSubmit}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: 6 }}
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
                    width: 180,
                    textAlign: 'center',
                    letterSpacing: '0.25em',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px solid var(--border-strong)',
                    background: 'var(--surface-elevated)',
                    fontSize: '1rem',
                  }}
                />
                {pinError && (
                  <span style={{ color: 'var(--signal-danger)', fontSize: '0.8rem', fontWeight: 500 }}>
                    {pinError}
                  </span>
                )}
                <button type="submit" className="btn-prominent">
                  <Unlock size={15} />
                  <span>解锁这一页</span>
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Paper Metadata Ribbon: Date, Notebook, Mood Stamp, Reminder Chip */}
              <div className="editor-meta-ribbon">
                <span className="tabular-nums">{formatRelativeDate(note.updatedAt)}</span>
                <span aria-hidden="true">·</span>

                <label style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <span className="skip-link">选择手帐本</span>
                  <select
                    value={note.notebookId}
                    disabled={isTrashed}
                    onChange={(e) => onUpdateNote(note.id, { notebookId: e.target.value })}
                    aria-label="所属手帐本"
                    style={{
                      border: '1px solid var(--border-subtle)',
                      background: 'color-mix(in srgb, var(--ink-primary) 5%, transparent)',
                      borderRadius: 'var(--radius-pill)',
                      padding: '3px 10px',
                      fontSize: '0.78rem',
                      fontWeight: 500,
                      color: 'var(--ink-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {notebooks.map((nb) => (
                      <option key={nb.id} value={nb.id}>
                        {nb.name}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Mood Stamp Picker */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    disabled={isTrashed}
                    onClick={() => setMoodPickerOpen((v) => !v)}
                    className="card-meta-pill"
                    style={{ border: '1px solid var(--border-subtle)', cursor: 'pointer', padding: '3px 10px' }}
                    aria-expanded={moodPickerOpen}
                    aria-label="选择今日心情印章"
                  >
                    {note.mood ? (
                      <CatMoodStamp mood={note.mood} size={18} showLabel />
                    ) : (
                      <span>+ 盖一枚心情印章</span>
                    )}
                  </button>

                  <AnimatePresence>
                    {moodPickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="liquid-glass-heavy"
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 6px)',
                          left: 0,
                          zIndex: 40,
                          padding: 10,
                          borderRadius: 'var(--radius-lg)',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, minmax(84px, 1fr))',
                          gap: 6,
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
                                gap: 4,
                                padding: '8px 6px',
                                borderRadius: 'var(--radius-sm)',
                                border: active
                                  ? '1.5px solid var(--accent)'
                                  : '1px solid var(--border-subtle)',
                                background: active ? 'var(--accent-soft)' : 'var(--surface-content)',
                                cursor: 'pointer',
                              }}
                            >
                              <CatMoodStamp mood={m} size={26} />
                              <span style={{ fontSize: '0.76rem', fontWeight: 600 }}>
                                {MOOD_META[m].label}
                              </span>
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Live Reminder Pill */}
                {reminderInfo && (
                  <button
                    type="button"
                    onClick={() => onOpenReminder(note.id)}
                    className={`card-meta-pill tabular-nums ${
                      reminderInfo.overdue ? 'is-overdue' : 'is-reminder'
                    }`}
                    style={{ border: 'none', cursor: 'pointer', padding: '3px 10px' }}
                  >
                    <GoldenBellIcon size={14} ringing={reminderInfo.soon || reminderInfo.overdue} />
                    <span>{reminderInfo.text}</span>
                  </button>
                )}

                {note.locked && (
                  <span className="card-meta-pill" style={{ color: 'var(--accent)' }}>
                    <Lock size={12} />
                    <span>已上锁</span>
                  </span>
                )}
              </div>

              {/* Editable Display Title */}
              <input
                type="text"
                className="editor-title-input"
                value={note.title}
                readOnly={isTrashed}
                onChange={(e) => onUpdateNote(note.id, { title: e.target.value })}
                placeholder="给这一页起个温柔的标题…"
                aria-label="备忘标题"
              />

              {/* Subtle Formatting Bar (hidden in preview or trash) */}
              {!previewMode && !isTrashed && (
                <div className="editor-format-bar" role="toolbar" aria-label="文本排版工具">
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('### ', '', '小标题')}
                    title="小标题"
                    aria-label="插入小标题"
                  >
                    <Heading2 size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('**', '**', '加粗文字')}
                    title="加粗"
                    aria-label="加粗"
                  >
                    <Bold size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('*', '*', '斜体文字')}
                    title="斜体"
                    aria-label="斜体"
                  >
                    <Italic size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('==', '==', '荧光标记')}
                    title="暖黄荧光高亮"
                    aria-label="暖黄荧光高亮"
                  >
                    <Highlighter size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('> ', '', '摘录或灵感金句')}
                    title="引用块"
                    aria-label="引用块"
                  >
                    <Quote size={15} />
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: 5 }}
                    onClick={() => insertFormat('`', '`', '代码')}
                    title="行内代码"
                    aria-label="行内代码"
                  >
                    <Code size={15} />
                  </button>
                  <span className="toolbar-divider" />
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: '5px 8px', fontSize: '0.78rem' }}
                    onClick={() => {
                      const nextInput = document.getElementById('add-checklist-input');
                      nextInput?.focus();
                    }}
                    title="添加待办勾选框"
                  >
                    <ListChecks size={15} />
                    <span>待办</span>
                  </button>
                  <button
                    type="button"
                    className="glass-btn"
                    style={{ minWidth: 30, minHeight: 30, padding: '5px 8px', fontSize: '0.78rem' }}
                    onClick={() => fileInputRef.current?.click()}
                    title="贴入本地照片"
                  >
                    <ImagePlus size={15} />
                    <span>贴图</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleImageUpload}
                  />
                </div>
              )}

              {/* Prose Body / Markdown Reading Preview */}
              {previewMode || isTrashed ? (
                <SafeMarkdownView content={note.content} />
              ) : (
                <textarea
                  ref={textareaRef}
                  className="editor-body-textarea"
                  value={note.content}
                  onChange={(e) => onUpdateNote(note.id, { content: e.target.value })}
                  placeholder="在这里自在写下今日想法、随笔或摘录… 支持 **加粗**、==荧光标记==、> 引用与 # 标题"
                  aria-label="备忘正文"
                />
              )}

              {/* Attached Scrapbook Photos */}
              {note.images && note.images.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
                    gap: 14,
                    marginTop: 16,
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
                      <span
                        style={{
                          position: 'absolute',
                          top: -8,
                          right: 12,
                          transform: 'rotate(12deg)',
                        }}
                      >
                        <PaperclipOrnament size={20} />
                      </span>
                      <img
                        src={img.dataUrl}
                        alt={img.caption || '手帐贴图'}
                        style={{
                          width: '100%',
                          height: 150,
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
                            top: 12,
                            left: 12,
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            border: 'none',
                            background: 'rgba(24,18,15,0.68)',
                            color: '#fff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                          }}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </figure>
                  ))}
                </div>
              )}

              {/* Interactive Checklist Section (echoing the checklist pad in app.jpg!) */}
              <div className="checklist-block">
                <div className="checklist-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ListChecks size={16} style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: '0.84rem', fontWeight: 650, color: 'var(--ink-secondary)' }}>
                      待办清单
                    </span>
                    {totalCount > 0 && <CheckProgressRing done={doneCount} total={totalCount} />}
                  </div>
                  {doneCount > 0 && !isTrashed && (
                    <button
                      type="button"
                      className="glass-btn"
                      style={{ minHeight: 26, fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}
                      onClick={() =>
                        onUpdateNote(
                          note.id,
                          { checklist: note.checklist.filter((c) => !c.done) },
                          true
                        )
                      }
                    >
                      清理已完成 ({doneCount})
                    </button>
                  )}
                </div>

                {/* Progress Bar */}
                {totalCount > 0 && (
                  <div
                    style={{
                      height: 4,
                      borderRadius: 99,
                      background: 'color-mix(in srgb, var(--ink-primary) 9%, transparent)',
                      overflow: 'hidden',
                      marginBottom: 12,
                    }}
                  >
                    <motion.div
                      initial={false}
                      animate={{ width: `${(doneCount / totalCount) * 100}%` }}
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                      style={{
                        height: '100%',
                        borderRadius: 99,
                        background:
                          doneCount === totalCount
                            ? 'var(--signal-success)'
                            : 'var(--accent-btn-bg, var(--accent))',
                      }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <AnimatePresence initial={false}>
                    {note.checklist.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="checklist-item-row"
                      >
                        <motion.button
                          type="button"
                          disabled={isTrashed}
                          whileTap={{ scale: 0.85 }}
                          onClick={() => onToggleCheckItem(note.id, item.id)}
                          className={`check-box-btn ${item.done ? 'is-done' : ''}`}
                          role="checkbox"
                          aria-checked={item.done}
                          aria-label={item.done ? `取消完成 ${item.text}` : `标记完成 ${item.text}`}
                        >
                          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                            <motion.path
                              d="M2.6 7.3L5.6 10.3L11.4 3.8"
                              stroke="#FFFFFF"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={false}
                              animate={{ pathLength: item.done ? 1 : 0, opacity: item.done ? 1 : 0 }}
                              transition={{ type: 'spring', stiffness: 480, damping: 30 }}
                            />
                          </svg>
                        </motion.button>

                        <input
                          type="text"
                          readOnly={isTrashed}
                          value={item.text}
                          onChange={(e) => handleUpdateCheckText(item.id, e.target.value)}
                          className={`check-text-input ${item.done ? 'is-done' : ''}`}
                          aria-label="待办内容"
                        />

                        {!isTrashed && (
                          <div style={{ display: 'inline-flex', gap: 2, opacity: 0.55 }}>
                            <button
                              type="button"
                              onClick={() => handleMoveCheckItem(idx, -1)}
                              disabled={idx === 0}
                              aria-label="上移此项"
                              style={{
                                border: 'none',
                                background: 'transparent',
                                cursor: idx === 0 ? 'default' : 'pointer',
                                padding: 3,
                                opacity: idx === 0 ? 0.3 : 1,
                              }}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveCheckItem(idx, 1)}
                              disabled={idx === note.checklist.length - 1}
                              aria-label="下移此项"
                              style={{
                                border: 'none',
                                background: 'transparent',
                                cursor: idx === note.checklist.length - 1 ? 'default' : 'pointer',
                                padding: 3,
                                opacity: idx === note.checklist.length - 1 ? 0.3 : 1,
                              }}
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveCheckItem(item.id)}
                              aria-label="删除此待办"
                              style={{
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                padding: 3,
                              }}
                            >
                              <X size={13} />
                            </button>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

                {!isTrashed && (
                  <form
                    onSubmit={handleAddChecklistItem}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, padding: '0 10px' }}
                  >
                    <Plus size={16} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
                    <input
                      id="add-checklist-input"
                      type="text"
                      value={newCheckText}
                      onChange={(e) => setNewCheckText(e.target.value)}
                      placeholder="添加一条待办，按回车快速记下…"
                      aria-label="新增待办事项"
                      style={{
                        flex: 1,
                        border: 'none',
                        background: 'transparent',
                        fontSize: '0.9rem',
                        padding: '6px 0',
                        outline: 'none',
                      }}
                    />
                    {newCheckText.trim() && (
                      <button
                        type="submit"
                        className="btn-secondary"
                        style={{ minHeight: 28, padding: '3px 10px', fontSize: '0.78rem' }}
                      >
                        加入
                      </button>
                    )}
                  </form>
                )}
              </div>

              {/* Tags Row */}
              <div className="tags-editor-row">
                {note.tags.map((tag) => (
                  <span key={tag} className="note-tag-pill">
                    <span>#{tag}</span>
                    {!isTrashed && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`移除标签 ${tag}`}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </span>
                ))}
                {!isTrashed && (
                  <input
                    type="text"
                    className="tag-add-input"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={handleAddTag}
                    placeholder="+ 添加标签…"
                    aria-label="添加新标签并按回车确认"
                  />
                )}
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* Show Back Button smoothly on compact screens */}
      <style>{`
        @media (max-width: 767px) {
          .mobile-only-back { display: inline-flex !important; }
        }
      `}</style>
    </main>
  );
};
