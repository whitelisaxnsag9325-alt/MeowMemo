import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  APP_NAME_ZH,
  APP_VERSION,
  AppSettings,
  NavSection,
  Notebook,
  Note,
  RepeatCadence,
  UndoEntry,
} from './types/memo';
import {
  computeNextReminderTime,
  downloadTextFile,
  generateId,
  loadInitialData,
  playSoftBellChime,
  saveNotebooks,
  saveNotes,
  saveSettings,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { NoteList } from './components/NoteList';
import { NoteEditor } from './components/NoteEditor';
import { TasksHubView } from './components/TasksHubView';
import { CalendarView } from './components/CalendarView';
import { ReminderSheet } from './components/ReminderSheet';
import { CommandPalette } from './components/CommandPalette';
import { ExportStudioSheet } from './components/ExportStudioSheet';
import { SettingsAboutSheet } from './components/SettingsAboutSheet';
import { MobileTabBar } from './components/MobileTabBar';
import { DestructiveConfirmDialog, DueReminderBanner, UndoToast } from './components/Overlays';

export default function App() {
  const initial = useMemo(() => loadInitialData(), []);

  const [notes, setNotes] = useState<Note[]>(initial.notes);
  const [notebooks, setNotebooks] = useState<Notebook[]>(initial.notebooks);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  const [activeSection, setActiveSection] = useState<NavSection>('all');
  const [activeNotebookId, setActiveNotebookId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const first = initial.notes.find((n) => !n.trashedAt);
    return first ? first.id : null;
  });
  // Uncommitted new-note draft: only added to notes[] when user explicitly clicks the ✓ confirm button
  const [draftNote, setDraftNote] = useState<Note | null>(null);
  const discardedDraftRef = useRef<Note | null>(null);

  // Responsive viewport detection
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 860px)').matches : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);

  // Modal sheets (strictly one at a time)
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [exportTargetId, setExportTargetId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [unlockedNoteIds, setUnlockedNoteIds] = useState<Set<string>>(() => new Set());
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastHasUndo, setToastHasUndo] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const [dueReminderNoteId, setDueReminderNoteId] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const onChange = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep latest notes & settings in refs for non-blocking background persistence & reminder timer
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Debounced localStorage writes so clicks and keystrokes never stall main thread
  useEffect(() => {
    const t = window.setTimeout(() => saveNotes(notes), 140);
    return () => window.clearTimeout(t);
  }, [notes]);

  useEffect(() => {
    const t = window.setTimeout(() => saveNotebooks(notebooks), 140);
    return () => window.clearTimeout(t);
  }, [notebooks]);

  useEffect(() => {
    const t = window.setTimeout(() => saveSettings(settings), 140);
    return () => window.clearTimeout(t);
  }, [settings]);

  // Ensure immediate flush if user closes or switches tab
  useEffect(() => {
    const flush = () => {
      saveNotes(notesRef.current);
      saveSettings(settingsRef.current);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const syncThemeChrome = () => {
      const isDark =
        settings.appearance === 'dark' || (settings.appearance === 'system' && mq.matches);
      const themeColor = isDark ? '#191412' : '#FAF3EC';
      const colorScheme = isDark ? 'dark' : 'light';

      if (settings.appearance === 'system') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', settings.appearance);
      }
      root.setAttribute('data-text-scale', settings.textScale);
      root.style.backgroundColor = themeColor;
      root.style.colorScheme = colorScheme;
      if (document.body) {
        document.body.style.backgroundColor = themeColor;
      }

      // Force iOS Safari & Home-Screen PWA to repaint top status bar / Dynamic Island immediately
      document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove());
      const freshThemeMeta = document.createElement('meta');
      freshThemeMeta.name = 'theme-color';
      freshThemeMeta.id = 'meta-theme-color';
      freshThemeMeta.content = themeColor;
      document.head.appendChild(freshThemeMeta);

      let schemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (!schemeMeta) {
        schemeMeta = document.createElement('meta');
        schemeMeta.name = 'color-scheme';
        document.head.appendChild(schemeMeta);
      }
      schemeMeta.content = colorScheme;
    };

    syncThemeChrome();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncThemeChrome);
      return () => mq.removeEventListener('change', syncThemeChrome);
    }
    mq.addListener(syncThemeChrome);
    return () => mq.removeListener(syncThemeChrome);
  }, [settings.appearance, settings.textScale]);

  const showToast = useCallback((msg: string, withUndo = false) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    setToastHasUndo(withUndo);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setToastHasUndo(false);
    }, 5200);
  }, []);

  const pushUndoSnapshot = useCallback(
    (label: string) => {
      setUndoStack((prev) => [
        ...prev.slice(-24),
        { id: generateId('undo'), label, snapshot: notes, selectedNoteId },
      ]);
    },
    [notes, selectedNoteId]
  );

  const handleUndo = useCallback(() => {
    if (discardedDraftRef.current) {
      const restored = discardedDraftRef.current;
      discardedDraftRef.current = null;
      setDraftNote(restored);
      setMobileEditorOpen(true);
      showToast('已恢复未保存的新建草稿', false);
      return;
    }
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setNotes(last.snapshot);
      if (last.selectedNoteId) setSelectedNoteId(last.selectedNoteId);
      showToast(`已撤销：${last.label}`, false);
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Stable Reminder Polling Engine (mounts ONCE, never tears down on every tap/keystroke)
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const currentNotes = notesRef.current;
      const currentSettings = settingsRef.current;
      const due = currentNotes.find(
        (n) =>
          !n.trashedAt &&
          n.reminder &&
          !n.reminder.completed &&
          n.reminder.dueAt <= now &&
          (!n.reminder.firedAt || n.reminder.firedAt < n.reminder.dueAt) &&
          (!n.reminder.snoozedUntil || n.reminder.snoozedUntil <= now)
      );

      if (due) {
        setDueReminderNoteId(due.id);
        setNotes((prev) =>
          prev.map((n) =>
            n.id === due.id && n.reminder
              ? { ...n, reminder: { ...n.reminder, firedAt: now } }
              : n
          )
        );
        if (currentSettings.soundEnabled) playSoftBellChime('bell');
        if (
          currentSettings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`${APP_NAME_ZH} · 铃铛提醒`, {
              body: due.title || '你有一条到点的备忘事项',
              icon: './assets/icon-192.png',
            });
          } catch {
            // ignore
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 10000);
    return () => window.clearInterval(timer);
  }, []);

  // Global Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setReminderTargetId(null);
        setExportTargetId(null);
        setSettingsOpen(false);
        setCommandOpen((v) => !v);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoStack.length, handleUndo]);

  // Deduplicated counts matching the unified 待办 view exactly (zero double-counting!)
  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.trashedAt);
    const byNotebook: Record<string, number> = {};
    let todoCount = 0;
    let hasDueReminders = false;

    for (const n of active) {
      byNotebook[n.notebookId] = (byNotebook[n.notebookId] ?? 0) + 1;
      if (n.locked) continue;

      const openChecks = n.checklist.filter((c) => !c.done).length;
      const hasActiveReminder = Boolean(n.reminder && !n.reminder.completed);
      if (hasActiveReminder) hasDueReminders = true;

      if (n.checklist.length > 0) {
        todoCount += openChecks;
      } else if (hasActiveReminder) {
        todoCount += 1;
      }
    }

    return {
      all: active.length,
      folded: active.filter((n) => n.folded).length,
      todoCount,
      hasDueReminders,
      trash: notes.filter((n) => Boolean(n.trashedAt)).length,
      byNotebook,
    };
  }, [notes]);

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeSection === 'trash') {
          if (!n.trashedAt) return false;
        } else {
          if (n.trashedAt) return false;
          if (activeSection === 'folded' && !n.folded) return false;
          if (activeSection === 'notebook' && activeNotebookId && n.notebookId !== activeNotebookId) {
            return false;
          }
        }
        if (!q) return true;
        const hay = [
          n.title,
          n.locked ? '' : n.content,
          ...n.tags,
          ...n.checklist.map((c) => c.text),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (activeSection !== 'trash' && a.folded !== b.folded) {
          return Number(b.folded) - Number(a.folded);
        }
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, activeSection, activeNotebookId, searchQuery]);

  const currentSectionTitle = useMemo(() => {
    if (activeSection === 'all') return '全部备忘';
    if (activeSection === 'folded') return '置顶收藏';
    if (activeSection === 'reminders') return '待办';
    if (activeSection === 'calendar') return '手帐日历';
    if (activeSection === 'trash') return '废纸篓';
    if (activeSection === 'notebook') {
      return notebooks.find((nb) => nb.id === activeNotebookId)?.name ?? '分类';
    }
    return '全部备忘';
  }, [activeSection, activeNotebookId, notebooks]);

  const selectedNote = useMemo(
    () => draftNote ?? notes.find((n) => n.id === selectedNoteId) ?? null,
    [draftNote, notes, selectedNoteId]
  );

  // Open an uncommitted new-note draft (only saved into notes[] after clicking ✓ confirm)
  const handleCreateNote = useCallback(
    (customDate?: Date) => {
      const now = customDate ? customDate.getTime() : Date.now();
      const targetNb =
        activeSection === 'notebook' && activeNotebookId
          ? activeNotebookId
          : notebooks[0]?.id ?? 'nb-daily';

      const freshDraft: Note = {
        id: generateId('draft'),
        title: '',
        content: '',
        checklist: [],
        notebookId: targetNb,
        tags: [],
        folded: activeSection === 'folded',
        paperTone: settings.defaultPaperTone,
        paperPattern: settings.defaultPaperPattern,
        fontStyle: 'sans',
        createdAt: now,
        updatedAt: Date.now(),
      };

      discardedDraftRef.current = null;
      setDraftNote(freshDraft);
      if (activeSection === 'trash' || activeSection === 'calendar' || activeSection === 'reminders') {
        setActiveSection('all');
      }
      setMobileEditorOpen(true);
    },
    [activeSection, activeNotebookId, notebooks, settings.defaultPaperTone, settings.defaultPaperPattern]
  );

  // Track most recently created note ID briefly for gentle arrival highlight
  const [freshNoteId, setFreshNoteId] = useState<string | null>(null);
  const freshTimerRef = useRef<number | null>(null);

  const markFreshNote = useCallback((id: string) => {
    if (freshTimerRef.current) window.clearTimeout(freshTimerRef.current);
    setFreshNoteId(id);
    freshTimerRef.current = window.setTimeout(() => setFreshNoteId(null), 1100);
  }, []);

  const handleConfirmCreateDraft = useCallback(() => {
    if (!draftNote) return;
    const hasContent = Boolean(
      draftNote.title.trim() ||
        draftNote.content.trim() ||
        draftNote.checklist.length > 0 ||
        (draftNote.images && draftNote.images.length > 0)
    );
    if (!hasContent) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const committed: Note = {
      ...draftNote,
      id: generateId('note'),
      updatedAt: Date.now(),
    };
    setNotes((prev) => [committed, ...prev]);
    setSelectedNoteId(committed.id);
    setDraftNote(null);
    discardedDraftRef.current = null;
    // Automatically dismiss compose view and return smoothly to main list on mobile
    setMobileEditorOpen(false);
    markFreshNote(committed.id);
    if (settings.soundEnabled) playSoftBellChime('check');
    showToast('已新建备忘');
  }, [draftNote, markFreshNote, settings.soundEnabled, showToast]);

  const handleCancelDraft = useCallback(() => {
    if (!draftNote) return;
    const hasContent = Boolean(
      draftNote.title.trim() ||
        draftNote.content.trim() ||
        draftNote.checklist.length > 0 ||
        (draftNote.images && draftNote.images.length > 0)
    );
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (hasContent) {
      discardedDraftRef.current = draftNote;
      showToast('已取消新建草稿', true);
    }
    setDraftNote(null);
    setMobileEditorOpen(false);
  }, [draftNote, showToast]);

  const handleQuickCapture = useCallback(
    (text: string, asChecklist: boolean, dueAt?: number) => {
      const now = Date.now();
      const targetNb =
        activeSection === 'notebook' && activeNotebookId
          ? activeNotebookId
          : asChecklist
            ? notebooks.find((nb) => nb.id === 'nb-todo')?.id ?? notebooks[0]?.id ?? 'nb-daily'
            : notebooks[0]?.id ?? 'nb-daily';

      const newNote: Note = {
        id: generateId('note'),
        title: text,
        content: '',
        checklist: asChecklist
          ? [{ id: generateId('chk'), text, done: false, createdAt: now }]
          : [],
        notebookId: targetNb,
        tags: [],
        folded: activeSection === 'folded',
        paperTone: asChecklist ? 'butter' : settings.defaultPaperTone,
        paperPattern: settings.defaultPaperPattern,
        fontStyle: 'sans',
        reminder: dueAt ? { dueAt, repeat: 'none', completed: false } : undefined,
        createdAt: now,
        updatedAt: now,
      };

      setNotes((prev) => [newNote, ...prev]);
      setSelectedNoteId(newNote.id);
      markFreshNote(newNote.id);
      if (settings.soundEnabled) playSoftBellChime(dueAt ? 'bell' : 'check');
      showToast(dueAt ? '已记下并自动设好铃铛提醒' : '已快速记下');
    },
    [activeSection, activeNotebookId, notebooks, settings.defaultPaperTone, settings.defaultPaperPattern, settings.soundEnabled, showToast, markFreshNote]
  );

  const handleQuickAddTaskFromHub = useCallback(
    (text: string, dueAt?: number) => {
      const now = Date.now();
      const todoNbId = notebooks.find((nb) => nb.id === 'nb-todo')?.id ?? notebooks[0]?.id ?? 'nb-daily';
      const newNote: Note = {
        id: generateId('note'),
        title: text,
        content: '',
        checklist: [{ id: generateId('chk'), text, done: false, createdAt: now }],
        notebookId: todoNbId,
        tags: [],
        folded: false,
        paperTone: 'butter',
        paperPattern: 'plain',
        fontStyle: 'sans',
        reminder: dueAt ? { dueAt, repeat: 'none', completed: false } : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [newNote, ...prev]);
      if (settings.soundEnabled) playSoftBellChime(dueAt ? 'bell' : 'check');
      showToast(dueAt ? '已添加待办并开启铃铛提醒' : '已加入待办清单');
    },
    [notebooks, settings.soundEnabled, showToast]
  );

  const handleUpdateNote = useCallback(
    (noteId: string, patch: Partial<Note>, recordUndo = false) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) => (prev ? { ...prev, ...patch, updatedAt: Date.now() } : prev));
        return;
      }
      if (recordUndo) pushUndoSnapshot('修改纸页内容');
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: Date.now() } : n))
      );
    },
    [draftNote, pushUndoSnapshot]
  );

  const handleToggleFold = useCallback(
    (noteId: string) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) => (prev ? { ...prev, folded: !prev.folded } : prev));
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, folded: !n.folded } : n))
        );
      }
      if (settings.soundEnabled) playSoftBellChime('fold');
    },
    [draftNote, settings.soundEnabled]
  );

  const handleToggleCheckItem = useCallback(
    (noteId: string, itemId: string) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) =>
          prev
            ? {
                ...prev,
                checklist: prev.checklist.map((c) =>
                  c.id === itemId ? { ...c, done: !c.done } : c
                ),
                updatedAt: Date.now(),
              }
            : prev
        );
      } else {
        setNotes((prev) =>
          prev.map((n) => {
            if (n.id !== noteId) return n;
            const nextChecklist = n.checklist.map((c) =>
              c.id === itemId ? { ...c, done: !c.done } : c
            );
            const allDone = nextChecklist.length > 0 && nextChecklist.every((c) => c.done);
            let nextReminder = n.reminder;
            if (allDone && n.reminder && !n.reminder.completed) {
              const nextCycle = computeNextReminderTime(n.reminder.dueAt, n.reminder.repeat);
              nextReminder = nextCycle
                ? { ...n.reminder, dueAt: nextCycle, firedAt: undefined, snoozedUntil: undefined }
                : { ...n.reminder, completed: true };
            }
            return {
              ...n,
              checklist: nextChecklist,
              reminder: nextReminder,
              updatedAt: Date.now(),
            };
          })
        );
      }
      if (settings.soundEnabled) playSoftBellChime('check');
    },
    [draftNote, settings.soundEnabled]
  );

  const handleDuplicateNote = useCallback(
    (noteId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      const now = Date.now();
      const copy: Note = {
        ...target,
        id: generateId('note'),
        title: target.title ? `${target.title}（副本）` : '',
        reminder: undefined,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [copy, ...prev]);
      setSelectedNoteId(copy.id);
      showToast('已复制为新的一页');
    },
    [notes, showToast]
  );

  const handleTrashNote = useCallback(
    (noteId: string) => {
      pushUndoSnapshot('移入废纸篓');
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, trashedAt: Date.now(), folded: false } : n))
      );
      if (selectedNoteId === noteId) {
        const next = visibleNotes.find((n) => n.id !== noteId);
        setSelectedNoteId(next ? next.id : null);
        setMobileEditorOpen(false);
      }
      showToast('已移入废纸篓', true);
    },
    [pushUndoSnapshot, selectedNoteId, visibleNotes, showToast]
  );

  const handleRestoreNote = useCallback(
    (noteId: string) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, trashedAt: undefined, updatedAt: Date.now() } : n))
      );
      showToast('已恢复到原分类');
    },
    [showToast]
  );

  const handlePermanentDeleteNote = useCallback(
    (noteId: string) => {
      setConfirmState({
        title: '永久删除这一页？',
        description: '删除后将无法恢复此页备忘与其中的待办清单。',
        confirmLabel: '永久删除',
        onConfirm: () => {
          setNotes((prev) => prev.filter((n) => n.id !== noteId));
          if (selectedNoteId === noteId) setSelectedNoteId(null);
          setConfirmState(null);
          showToast('已永久删除');
        },
      });
    },
    [selectedNoteId, showToast]
  );

  const handleEmptyTrash = useCallback(() => {
    setConfirmState({
      title: '清空废纸篓？',
      description: `废纸篓中的 ${counts.trash} 页备忘将被彻底移除，此操作无法撤销。`,
      confirmLabel: '清空废纸篓',
      onConfirm: () => {
        setNotes((prev) => prev.filter((n) => !n.trashedAt));
        setSelectedNoteId(null);
        setConfirmState(null);
        showToast('废纸篓已清空');
      },
    });
  }, [counts.trash, showToast]);

  const handleCreateNotebook = useCallback((name: string) => {
    const nb: Notebook = {
      id: generateId('nb'),
      name,
      icon: 'folder',
      createdAt: Date.now(),
    };
    setNotebooks((prev) => [...prev, nb]);
    setActiveSection('notebook');
    setActiveNotebookId(nb.id);
  }, []);

  const handleSaveReminder = useCallback(
    (noteId: string, dueAt: number, repeat: RepeatCadence) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) =>
          prev
            ? {
                ...prev,
                reminder: { dueAt, repeat, completed: false, firedAt: undefined, snoozedUntil: undefined },
                updatedAt: Date.now(),
              }
            : prev
        );
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  reminder: { dueAt, repeat, completed: false, firedAt: undefined, snoozedUntil: undefined },
                  updatedAt: Date.now(),
                }
              : n
          )
        );
      }
      if (settings.soundEnabled) playSoftBellChime('bell');
      showToast('铃铛提醒已设定');
    },
    [draftNote, settings.soundEnabled, showToast]
  );

  const handleClearReminder = useCallback(
    (noteId: string) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) => (prev ? { ...prev, reminder: undefined, updatedAt: Date.now() } : prev));
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, reminder: undefined, updatedAt: Date.now() } : n))
        );
      }
      showToast('已移除提醒');
    },
    [draftNote, showToast]
  );

  const handleSnoozeTo = useCallback(
    (noteId: string, targetTs: number, label: string) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) =>
          prev && prev.reminder
            ? {
                ...prev,
                reminder: {
                  ...prev.reminder,
                  dueAt: targetTs,
                  snoozedUntil: targetTs,
                  firedAt: undefined,
                  completed: false,
                },
              }
            : prev
        );
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId && n.reminder
              ? {
                  ...n,
                  reminder: {
                    ...n.reminder,
                    dueAt: targetTs,
                    snoozedUntil: targetTs,
                    firedAt: undefined,
                    completed: false,
                  },
                }
              : n
          )
        );
      }
      setDueReminderNoteId(null);
      if (settings.soundEnabled) playSoftBellChime('fold');
      showToast(`已设为稍后提醒：${label}`);
    },
    [draftNote, settings.soundEnabled, showToast]
  );

  const handleCompleteReminder = useCallback(
    (noteId: string) => {
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== noteId || !n.reminder) return n;
          const nextCycle = computeNextReminderTime(n.reminder.dueAt, n.reminder.repeat);
          if (nextCycle) {
            return {
              ...n,
              reminder: { ...n.reminder, dueAt: nextCycle, firedAt: undefined, snoozedUntil: undefined },
            };
          }
          return { ...n, reminder: { ...n.reminder, completed: true } };
        })
      );
      setDueReminderNoteId(null);
      if (settings.soundEnabled) playSoftBellChime('check');
      showToast('提醒已完成');
    },
    [settings.soundEnabled, showToast]
  );

  const handleEnableNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') return false;
    try {
      const perm = await Notification.requestPermission();
      const granted = perm === 'granted';
      setSettings((s) => ({ ...s, notificationsEnabled: granted }));
      return granted;
    } catch {
      return false;
    }
  }, []);

  const buildBackupPayload = useCallback(() => {
    return JSON.stringify(
      {
        app: 'MeowMemo',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        notebooks,
        notes,
      },
      null,
      2
    );
  }, [notebooks, notes]);

  const handleExportBackup = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `MeowMemo-backup-v${APP_VERSION}-${stamp}.json`,
      buildBackupPayload(),
      'application/json;charset=utf-8'
    );
    setSettings((s) => ({ ...s, lastBackupAt: Date.now() }));
    showToast('已导出本地 JSON 备份文件');
  }, [buildBackupPayload, showToast]);

  const handleCopyBackupJson = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(buildBackupPayload());
      setSettings((s) => ({ ...s, lastBackupAt: Date.now() }));
      return true;
    } catch {
      return false;
    }
  }, [buildBackupPayload]);

  const handleImportBackup = useCallback(
    (jsonText: string, mode: 'merge' | 'replace' = 'merge') => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!Array.isArray(parsed.notes)) {
          return { ok: false, message: '备份格式不正确，未找到 notes 数据。' };
        }
        pushUndoSnapshot(mode === 'merge' ? '合并导入备份' : '覆盖恢复备份');

        const incomingNotebooks: Notebook[] = Array.isArray(parsed.notebooks)
          ? parsed.notebooks
          : [];
        const incomingNotes: Note[] = parsed.notes;

        if (mode === 'replace') {
          if (incomingNotebooks.length > 0) setNotebooks(incomingNotebooks);
          setNotes(incomingNotes);
          const firstActive = incomingNotes.find((n) => !n.trashedAt);
          setSelectedNoteId(firstActive ? firstActive.id : null);
          return { ok: true, message: `已完整恢复 ${incomingNotes.length} 页备忘！` };
        }

        // Smart merge: keep newer updatedAt on matching IDs & add missing items safely
        if (incomingNotebooks.length > 0) {
          setNotebooks((prev) => {
            const byId = new Map(prev.map((nb) => [nb.id, nb]));
            for (const nb of incomingNotebooks) {
              if (!byId.has(nb.id)) byId.set(nb.id, nb);
            }
            return Array.from(byId.values());
          });
        }

        let addedCount = 0;
        let updatedCount = 0;
        setNotes((prev) => {
          const byId = new Map(prev.map((n) => [n.id, n]));
          for (const item of incomingNotes) {
            const existing = byId.get(item.id);
            if (!existing) {
              byId.set(item.id, item);
              addedCount++;
            } else if ((item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
              byId.set(item.id, item);
              updatedCount++;
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        });

        return {
          ok: true,
          message: `智能合并完成：新增 ${addedCount} 页，更新 ${updatedCount} 页（可按撤销还原）。`,
        };
      } catch {
        return { ok: false, message: '无法解析 JSON 内容，请确认备份文件或文本完整。' };
      }
    },
    [pushUndoSnapshot]
  );

  const handleSelectNote = useCallback(
    (noteId: string) => {
      setDraftNote(null);
      setSelectedNoteId(noteId);
      setMobileEditorOpen(true);
      if (activeSection === 'calendar' || activeSection === 'reminders') {
        setActiveSection('all');
      }
    },
    [activeSection]
  );

  const handleSelectSection = useCallback((section: NavSection, nbId?: string | null) => {
    setDraftNote(null);
    setActiveSection(section);
    setActiveNotebookId(nbId ?? null);
    setMobileEditorOpen(false);
  }, []);

  const dueReminderNote = useMemo(
    () => notes.find((n) => n.id === dueReminderNoteId) ?? null,
    [notes, dueReminderNoteId]
  );

  const reminderTargetNote = useMemo(
    () =>
      draftNote && draftNote.id === reminderTargetId
        ? draftNote
        : notes.find((n) => n.id === reminderTargetId) ?? null,
    [draftNote, notes, reminderTargetId]
  );

  const exportTargetNote = useMemo(
    () => notes.find((n) => n.id === exportTargetId) ?? null,
    [notes, exportTargetId]
  );

  const toggleSidebarHandler = () => {
    if (isNarrowViewport) setDrawerOpen((v) => !v);
    else setSidebarOpen((v) => !v);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell desk-backdrop">
        <a href="#main-editor" className="skip-link">
          跳至正文编辑区
        </a>

        {/* Pane 1: Calm Floating Liquid Glass Sidebar (hidden on <=860px) */}
        <AnimatePresence initial={false}>
          {!isNarrowViewport && sidebarOpen && !focusMode && (
            <motion.div
              key="desktop-sidebar"
              className="desktop-sidebar-wrap"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 268, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              style={{ overflow: 'hidden', display: 'flex', flexShrink: 0 }}
            >
              <Sidebar
                activeSection={activeSection}
                activeNotebookId={activeNotebookId}
                notebooks={notebooks}
                counts={counts}
                onSelectSection={handleSelectSection}
                onCreateNote={() => handleCreateNote()}
                onCreateNotebook={handleCreateNotebook}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Slide-over Sidebar Drawer on Compact / Tablet */}
        <AnimatePresence>
          {drawerOpen && (
            <motion.div
              className="sheet-backdrop"
              style={{ justifyContent: 'flex-start', alignItems: 'stretch', padding: 0 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
            >
              <motion.div
                initial={{ x: -280 }}
                animate={{ x: 0 }}
                exit={{ x: -280 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                onClick={(e) => e.stopPropagation()}
                style={{ display: 'flex', height: '100%' }}
              >
                <Sidebar
                  isDrawer
                  onCloseDrawer={() => setDrawerOpen(false)}
                  activeSection={activeSection}
                  activeNotebookId={activeNotebookId}
                  notebooks={notebooks}
                  counts={counts}
                  onSelectSection={handleSelectSection}
                  onCreateNote={() => handleCreateNote()}
                  onCreateNotebook={handleCreateNotebook}
                  onOpenSettings={() => {
                    setDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace Switch: Unified Todo / Calendar / Master-Detail Notes */}
        {activeSection === 'reminders' ? (
          <TasksHubView
            notes={notes}
            defaultSnoozeMinutes={settings.snoozeMinutes ?? 15}
            showSidebarToggle={!sidebarOpen || isNarrowViewport}
            onToggleSidebar={toggleSidebarHandler}
            onToggleCheckItem={handleToggleCheckItem}
            onCompleteReminder={handleCompleteReminder}
            onSnoozeTo={handleSnoozeTo}
            onOpenNote={handleSelectNote}
            onOpenReminderSheet={(id) => setReminderTargetId(id)}
            onQuickAddTask={handleQuickAddTaskFromHub}
          />
        ) : activeSection === 'calendar' ? (
          <CalendarView
            notes={notes}
            showSidebarToggle={!sidebarOpen || isNarrowViewport}
            onToggleSidebar={toggleSidebarHandler}
            onSelectNote={handleSelectNote}
            onCreateNoteForDate={(d) => handleCreateNote(d)}
          />
        ) : (
          <>
            {!focusMode && (
              <NoteList
                title={currentSectionTitle}
                section={activeSection}
                notes={visibleNotes}
                selectedNoteId={selectedNoteId}
                freshNoteId={freshNoteId}
                searchQuery={searchQuery}
                showSidebarToggle={!sidebarOpen || isNarrowViewport}
                mobileHidden={mobileEditorOpen}
                onSearchChange={setSearchQuery}
                onSelectNote={handleSelectNote}
                onCreateNote={() => handleCreateNote()}
                onQuickCapture={handleQuickCapture}
                onToggleFold={handleToggleFold}
                onTrashNote={handleTrashNote}
                onRestoreNote={handleRestoreNote}
                onPermanentDeleteNote={handlePermanentDeleteNote}
                onEmptyTrash={handleEmptyTrash}
                onToggleSidebar={toggleSidebarHandler}
              />
            )}

            <NoteEditor
              note={selectedNote}
              isDraft={Boolean(draftNote)}
              notebooks={notebooks}
              focusMode={focusMode}
              showCoilBinding={settings.showCoilBinding}
              hasPasscode={Boolean(settings.passcodeHash)}
              passcodeHash={settings.passcodeHash}
              unlockedNoteIds={unlockedNoteIds}
              mobileHidden={!mobileEditorOpen}
              onUnlockNote={(id) => setUnlockedNoteIds((prev) => new Set(prev).add(id))}
              onRequestSetPasscode={() => {
                setSettingsOpen(true);
                showToast('请先在偏好设置中设定 4 位私密口令');
              }}
              onMobileBack={() => {
                if (document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setMobileEditorOpen(false);
              }}
              onConfirmCreateDraft={handleConfirmCreateDraft}
              onCancelDraft={handleCancelDraft}
              onToggleFocusMode={() => setFocusMode((v) => !v)}
              onUpdateNote={handleUpdateNote}
              onToggleFold={handleToggleFold}
              onToggleCheckItem={handleToggleCheckItem}
              onOpenReminder={(id) => setReminderTargetId(id)}
              onOpenExport={(id) => setExportTargetId(id)}
              onDuplicateNote={handleDuplicateNote}
              onTrashNote={handleTrashNote}
              onRestoreNote={handleRestoreNote}
              onPermanentDeleteNote={handlePermanentDeleteNote}
              onCreateNote={() => handleCreateNote()}
              onNotify={(msg) => showToast(msg)}
            />
          </>
        )}

        {/* Mobile Floating Liquid Glass Bottom Tab Bar */}
        {!mobileEditorOpen && (
          <MobileTabBar
            activeSection={activeSection}
            actionCount={counts.todoCount}
            onSelectSection={(sec) => handleSelectSection(sec)}
            onCreateNote={() => handleCreateNote()}
          />
        )}

        {/* Modal Liquid Glass Sheets */}
        <ReminderSheet
          note={reminderTargetNote}
          snoozeMinutes={settings.snoozeMinutes ?? 15}
          notificationsEnabled={settings.notificationsEnabled}
          onChangeSnoozeMinutes={(mins) => setSettings((prev) => ({ ...prev, snoozeMinutes: mins }))}
          onEnableNotifications={handleEnableNotifications}
          onSaveReminder={handleSaveReminder}
          onSnoozeTo={handleSnoozeTo}
          onClearReminder={handleClearReminder}
          onClose={() => setReminderTargetId(null)}
        />

        <CommandPalette
          open={commandOpen}
          notes={notes}
          onClose={() => setCommandOpen(false)}
          onSelectNote={handleSelectNote}
          onCreateNote={() => handleCreateNote()}
          onOpenCalendar={() => handleSelectSection('calendar')}
        />

        <ExportStudioSheet
          note={exportTargetNote}
          notebookName={
            exportTargetNote
              ? notebooks.find((nb) => nb.id === exportTargetNote.notebookId)?.name
              : undefined
          }
          onClose={() => setExportTargetId(null)}
        />

        <SettingsAboutSheet
          open={settingsOpen}
          settings={settings}
          noteCount={counts.all}
          notebookCount={notebooks.length}
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onExportBackup={handleExportBackup}
          onCopyBackupJson={handleCopyBackupJson}
          onImportBackup={handleImportBackup}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Ambient Feedback Overlays */}
        <DueReminderBanner
          note={dueReminderNote}
          defaultSnoozeMinutes={settings.snoozeMinutes ?? 15}
          onOpenNote={(id) => {
            handleSelectNote(id);
            setDueReminderNoteId(null);
          }}
          onSnoozeTo={handleSnoozeTo}
          onComplete={handleCompleteReminder}
          onDismiss={() => setDueReminderNoteId(null)}
        />

        <UndoToast
          message={toastMessage}
          canUndo={toastHasUndo && (undoStack.length > 0 || Boolean(discardedDraftRef.current))}
          onUndo={handleUndo}
          onDismiss={() => setToastMessage(null)}
        />

        <DestructiveConfirmDialog
          open={Boolean(confirmState)}
          title={confirmState?.title ?? ''}
          description={confirmState?.description ?? ''}
          confirmLabel={confirmState?.confirmLabel ?? '确认删除'}
          onConfirm={() => confirmState?.onConfirm()}
          onCancel={() => setConfirmState(null)}
        />
      </div>
    </MotionConfig>
  );
}
