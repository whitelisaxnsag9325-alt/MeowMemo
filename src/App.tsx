import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  APP_NAME_ZH,
  APP_VERSION,
  AppSettings,
  NavSection,
  Note,
  ReminderTarget,
  RepeatCadence,
  TodoItem,
  UndoEntry,
} from './types/memo';
import {
  computeNextReminderTime,
  downloadTextFile,
  generateId,
  getNoteDisplayTitle,
  loadHasCreatedNote,
  loadInitialData,
  markHasCreatedNote,
  playSoftBellChime,
  saveNotes,
  saveSettings,
  saveTodos,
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

const ACTIVE_SECTION_KEY = 'meowmemo_active_section_v1';
const VALID_SECTIONS: NavSection[] = ['all', 'folded', 'reminders', 'calendar', 'trash'];

function loadInitialSection(): NavSection {
  try {
    const hash = window.location.hash.replace(/^#/, '') as NavSection;
    if (VALID_SECTIONS.includes(hash)) return hash;
    const saved = localStorage.getItem(ACTIVE_SECTION_KEY) as NavSection | null;
    if (saved && VALID_SECTIONS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'all';
}

export default function App() {
  const initial = useMemo(() => loadInitialData(), []);

  // Completely decoupled data stores: pure Memos (notes) & standalone Todos (todos)
  const [notes, setNotes] = useState<Note[]>(initial.notes);
  const [todos, setTodos] = useState<TodoItem[]>(initial.todos);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const s = initial.settings;
    // Automatically keep browser notification switch permanently enabled once granted
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      !s.notificationsDisabledByUser
    ) {
      return { ...s, notificationsEnabled: true };
    }
    return s;
  });
  const [hasCreatedNote, setHasCreatedNote] = useState<boolean>(() =>
    loadHasCreatedNote(initial.notes)
  );

  const markCreatedOnce = useCallback(() => {
    markHasCreatedNote();
    setHasCreatedNote(true);
  }, []);

  const [activeSection, setActiveSection] = useState<NavSection>(loadInitialSection);
  const returnSectionRef = useRef<NavSection | null>(null);
  const [todoInputFocusTick, setTodoInputFocusTick] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const first = initial.notes.find((n) => !n.trashedAt);
    return first ? first.id : null;
  });
  // Uncommitted new-note draft: only added to notes[] when user explicitly clicks ✓ confirm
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
  const [reminderTargetRef, setReminderTargetRef] = useState<{
    kind: 'note' | 'todo';
    id: string;
  } | null>(null);
  const [exportTargetId, setExportTargetId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [unlockedNoteIds, setUnlockedNoteIds] = useState<Set<string>>(() => new Set());
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastHasUndo, setToastHasUndo] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const [dueReminderRef, setDueReminderRef] = useState<{
    kind: 'note' | 'todo';
    id: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Persist active tab & sync URL hash via replaceState (tabs are peer views, never Back traps!)
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_SECTION_KEY, activeSection);
      if (!window.history.state?.mmOverlay) {
        const nextHash = `#${activeSection}`;
        if (window.location.hash !== nextHash) {
          window.history.replaceState({ mmRoot: true, section: activeSection }, '', nextHash);
        }
      }
    } catch {
      // ignore
    }
  }, [activeSection]);

  // Intercept iPhone edge-swipe Back / browser Back for overlays & mobile editor so staying on 待办 never bounces back to 备忘!
  const hasOverlayOpen = Boolean(
    reminderTargetRef ||
      settingsOpen ||
      exportTargetId ||
      commandOpen ||
      drawerOpen ||
      confirmState ||
      (isNarrowViewport && mobileEditorOpen)
  );
  const overlayPushedRef = useRef(false);
  const overlayCloseRef = useRef<() => void>(() => {});
  overlayCloseRef.current = () => {
    if (confirmState) {
      setConfirmState(null);
    } else if (reminderTargetRef) {
      setReminderTargetRef(null);
    } else if (exportTargetId) {
      setExportTargetId(null);
    } else if (commandOpen) {
      setCommandOpen(false);
    } else if (settingsOpen) {
      setSettingsOpen(false);
    } else if (drawerOpen) {
      setDrawerOpen(false);
    } else if (mobileEditorOpen) {
      setDraftNote(null);
      setMobileEditorOpen(false);
      if (returnSectionRef.current) {
        setActiveSection(returnSectionRef.current);
        returnSectionRef.current = null;
      }
    }
  };

  useEffect(() => {
    if (hasOverlayOpen && !overlayPushedRef.current) {
      overlayPushedRef.current = true;
      try {
        window.history.pushState(
          { mmOverlay: true, section: activeSection },
          '',
          window.location.hash || `#${activeSection}`
        );
      } catch {
        // ignore
      }
    } else if (!hasOverlayOpen && overlayPushedRef.current) {
      overlayPushedRef.current = false;
      if (window.history.state?.mmOverlay) {
        window.history.back();
      }
    }
  }, [hasOverlayOpen, activeSection]);

  useEffect(() => {
    const onPopState = () => {
      if (overlayPushedRef.current) {
        overlayPushedRef.current = false;
        overlayCloseRef.current();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const onChange = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep latest state in refs for non-blocking background persistence & reminder timer
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const todosRef = useRef(todos);
  todosRef.current = todos;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Debounced localStorage writes so taps and keystrokes never stall main thread
  useEffect(() => {
    const t = window.setTimeout(() => saveNotes(notes), 140);
    return () => window.clearTimeout(t);
  }, [notes]);

  useEffect(() => {
    const t = window.setTimeout(() => saveTodos(todos), 140);
    return () => window.clearTimeout(t);
  }, [todos]);

  useEffect(() => {
    const t = window.setTimeout(() => saveSettings(settings), 140);
    return () => window.clearTimeout(t);
  }, [settings]);

  // Immediate flush on close, backgrounding, or PWA auto-update reload
  useEffect(() => {
    const flush = () => {
      saveNotes(notesRef.current);
      saveTodos(todosRef.current);
      saveSettings(settingsRef.current);
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('meowmemo:flush', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('meowmemo:flush', flush);
    };
  }, []);

  // Seamless iPhone dynamic theme-color / color-scheme / safe-area backdrop sync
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
        {
          id: generateId('undo'),
          label,
          notesSnapshot: notes,
          todosSnapshot: todos,
          selectedNoteId,
        },
      ]);
    },
    [notes, todos, selectedNoteId]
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
      setNotes(last.notesSnapshot);
      setTodos(last.todosSnapshot);
      if (last.selectedNoteId) setSelectedNoteId(last.selectedNoteId);
      showToast(`已撤销：${last.label}`, false);
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Unified Reminder Polling Engine (checks both standalone Todos and Memos)
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const currentSettings = settingsRef.current;

      const dueTodo = todosRef.current.find(
        (t) =>
          !t.done &&
          t.reminder &&
          !t.reminder.completed &&
          t.reminder.dueAt <= now &&
          (!t.reminder.firedAt || t.reminder.firedAt < t.reminder.dueAt) &&
          (!t.reminder.snoozedUntil || t.reminder.snoozedUntil <= now)
      );

      if (dueTodo) {
        setDueReminderRef({ kind: 'todo', id: dueTodo.id });
        setTodos((prev) =>
          prev.map((t) =>
            t.id === dueTodo.id && t.reminder
              ? { ...t, reminder: { ...t.reminder, firedAt: now } }
              : t
          )
        );
        if (currentSettings.soundEnabled) playSoftBellChime('bell');
        if (
          currentSettings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`${APP_NAME_ZH} · 待办提醒`, {
              body: dueTodo.text,
              icon: './assets/icon-192.png',
            });
          } catch {
            // ignore
          }
        }
        return;
      }

      const dueNote = notesRef.current.find(
        (n) =>
          !n.trashedAt &&
          n.reminder &&
          !n.reminder.completed &&
          n.reminder.dueAt <= now &&
          (!n.reminder.firedAt || n.reminder.firedAt < n.reminder.dueAt) &&
          (!n.reminder.snoozedUntil || n.reminder.snoozedUntil <= now)
      );

      if (dueNote) {
        setDueReminderRef({ kind: 'note', id: dueNote.id });
        setNotes((prev) =>
          prev.map((n) =>
            n.id === dueNote.id && n.reminder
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
            new Notification(`${APP_NAME_ZH} · 备忘提醒`, {
              body: getNoteDisplayTitle(dueNote) || '你有一条到点的备忘',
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
        setReminderTargetRef(null);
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

  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.trashedAt);
    const openTodos = todos.filter((t) => !t.done);
    const hasDueReminders = openTodos.some((t) => Boolean(t.reminder && !t.reminder.completed));

    return {
      all: active.length,
      folded: active.filter((n) => n.folded).length,
      todoCount: openTodos.length,
      hasDueReminders,
      trash: notes.filter((n) => Boolean(n.trashedAt)).length,
    };
  }, [notes, todos]);

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeSection === 'trash') {
          if (!n.trashedAt) return false;
        } else {
          if (n.trashedAt) return false;
          if (activeSection === 'folded' && !n.folded) return false;
        }
        if (!q) return true;
        const hay = [n.title, n.locked ? '' : n.content, ...n.tags].join(' ').toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (activeSection !== 'trash' && a.folded !== b.folded) {
          return Number(b.folded) - Number(a.folded);
        }
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, activeSection, searchQuery]);

  const currentSectionTitle = useMemo(() => {
    if (activeSection === 'all') return '全部备忘';
    if (activeSection === 'folded') return '置顶收藏';
    if (activeSection === 'reminders') return '待办';
    if (activeSection === 'calendar') return '手帐日历';
    if (activeSection === 'trash') return '废纸篓';
    return '全部备忘';
  }, [activeSection]);

  const selectedNote = useMemo(
    () => draftNote ?? notes.find((n) => n.id === selectedNoteId) ?? null,
    [draftNote, notes, selectedNoteId]
  );

  // Open an uncommitted new-note draft (only saved after clicking ✓ confirm)
  const handleCreateNote = useCallback(
    (customDate?: Date) => {
      const now = customDate ? customDate.getTime() : Date.now();
      const freshDraft: Note = {
        id: generateId('draft'),
        title: '',
        content: '',
        checklist: [],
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
      if (activeSection === 'calendar' || activeSection === 'reminders') {
        returnSectionRef.current = activeSection;
        setActiveSection('all');
      } else {
        returnSectionRef.current = null;
        if (activeSection === 'trash') setActiveSection('all');
      }
      setMobileEditorOpen(true);
    },
    [activeSection, settings.defaultPaperTone, settings.defaultPaperPattern]
  );

  const [freshNoteId, setFreshNoteId] = useState<string | null>(null);
  const freshTimerRef = useRef<number | null>(null);

  const markFreshNote = useCallback((id: string) => {
    if (freshTimerRef.current) window.clearTimeout(freshTimerRef.current);
    setFreshNoteId(id);
    freshTimerRef.current = window.setTimeout(() => setFreshNoteId(null), 600);
  }, []);

  const handleConfirmCreateDraft = useCallback(() => {
    if (!draftNote) return;
    const hasContent = Boolean(
      draftNote.title.trim() ||
        draftNote.content.trim() ||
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
    markCreatedOnce();
    setSelectedNoteId(committed.id);
    setDraftNote(null);
    discardedDraftRef.current = null;
    setMobileEditorOpen(false);
    markFreshNote(committed.id);
    if (settings.soundEnabled) playSoftBellChime('check');
    showToast('已新建备忘');
  }, [draftNote, markCreatedOnce, markFreshNote, settings.soundEnabled, showToast]);

  const handleCancelDraft = useCallback(() => {
    if (!draftNote) return;
    const hasContent = Boolean(
      draftNote.title.trim() ||
        draftNote.content.trim() ||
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
    if (returnSectionRef.current) {
      setActiveSection(returnSectionRef.current);
      returnSectionRef.current = null;
    }
  }, [draftNote, showToast]);

  // Pure Memo Quick Capture (never creates a todo!)
  const handleQuickCapture = useCallback(
    (text: string, dueAt?: number) => {
      const now = Date.now();
      const newNote: Note = {
        id: generateId('note'),
        title: text,
        content: '',
        checklist: [],
        tags: [],
        folded: activeSection === 'folded',
        paperTone: settings.defaultPaperTone,
        paperPattern: settings.defaultPaperPattern,
        fontStyle: 'sans',
        reminder: dueAt ? { dueAt, repeat: 'none', completed: false } : undefined,
        createdAt: now,
        updatedAt: now,
      };

      setNotes((prev) => [newNote, ...prev]);
      markCreatedOnce();
      setSelectedNoteId(newNote.id);
      markFreshNote(newNote.id);
      if (settings.soundEnabled) playSoftBellChime(dueAt ? 'bell' : 'check');
      showToast(dueAt ? '已记下并设好提醒' : '已快速记下');
    },
    [
      activeSection,
      settings.defaultPaperTone,
      settings.defaultPaperPattern,
      settings.soundEnabled,
      showToast,
      markFreshNote,
      markCreatedOnce,
    ]
  );

  // Standalone Todo CRUD (100% isolated from Memos!)
  const handleAddTodo = useCallback(
    (text: string, dueAt?: number) => {
      const now = Date.now();
      const item: TodoItem = {
        id: generateId('todo'),
        text,
        done: false,
        reminder: dueAt ? { dueAt, repeat: 'none', completed: false } : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setTodos((prev) => [item, ...prev]);
      if (settings.soundEnabled) playSoftBellChime(dueAt ? 'bell' : 'check');
      showToast(dueAt ? '已添加待办并开启提醒' : '已添加待办');
    },
    [settings.soundEnabled, showToast]
  );

  const handleToggleTodo = useCallback(
    (todoId: string) => {
      setTodos((prev) =>
        prev.map((t) => {
          if (t.id !== todoId) return t;
          const nextDone = !t.done;
          let nextReminder = t.reminder;
          if (nextDone && t.reminder && !t.reminder.completed) {
            const nextCycle = computeNextReminderTime(t.reminder.dueAt, t.reminder.repeat);
            nextReminder = nextCycle
              ? { ...t.reminder, dueAt: nextCycle, firedAt: undefined, snoozedUntil: undefined }
              : { ...t.reminder, completed: true };
          }
          return {
            ...t,
            done: nextDone,
            reminder: nextReminder,
            updatedAt: Date.now(),
          };
        })
      );
      if (settings.soundEnabled) playSoftBellChime('check');
    },
    [settings.soundEnabled]
  );

  const handleDeleteTodo = useCallback(
    (todoId: string) => {
      pushUndoSnapshot('删除待办');
      setTodos((prev) => prev.filter((t) => t.id !== todoId));
      showToast('已删除待办', true);
    },
    [pushUndoSnapshot, showToast]
  );

  const handleClearCompletedTodos = useCallback(() => {
    pushUndoSnapshot('清空已完成待办');
    setTodos((prev) => prev.filter((t) => !t.done));
    showToast('已清空已完成待办', true);
  }, [pushUndoSnapshot, showToast]);

  const handleUpdateNote = useCallback(
    (noteId: string, patch: Partial<Note>, recordUndo = false) => {
      if (draftNote && draftNote.id === noteId) {
        setDraftNote((prev) => (prev ? { ...prev, ...patch, updatedAt: Date.now() } : prev));
        return;
      }
      if (recordUndo) pushUndoSnapshot('修改备忘内容');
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
      showToast('已恢复到全部备忘');
    },
    [showToast]
  );

  const handlePermanentDeleteNote = useCallback(
    (noteId: string) => {
      setConfirmState({
        title: '永久删除这一页？',
        description: '删除后将无法恢复此页备忘。',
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

  // Unified Reminder Handlers (works identically for pure Memos AND standalone Todos)
  const handleSaveReminder = useCallback(
    (kind: 'note' | 'todo', id: string, dueAt: number, repeat: RepeatCadence) => {
      const nextRem = { dueAt, repeat, completed: false, firedAt: undefined, snoozedUntil: undefined };
      if (kind === 'todo') {
        setTodos((prev) =>
          prev.map((t) => (t.id === id ? { ...t, reminder: nextRem, updatedAt: Date.now() } : t))
        );
      } else if (draftNote && draftNote.id === id) {
        setDraftNote((prev) => (prev ? { ...prev, reminder: nextRem, updatedAt: Date.now() } : prev));
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === id ? { ...n, reminder: nextRem, updatedAt: Date.now() } : n))
        );
      }
      if (settings.soundEnabled) playSoftBellChime('bell');
      showToast('提醒已设定');
    },
    [draftNote, settings.soundEnabled, showToast]
  );

  const handleClearReminder = useCallback(
    (kind: 'note' | 'todo', id: string) => {
      if (kind === 'todo') {
        setTodos((prev) =>
          prev.map((t) => (t.id === id ? { ...t, reminder: undefined, updatedAt: Date.now() } : t))
        );
      } else if (draftNote && draftNote.id === id) {
        setDraftNote((prev) => (prev ? { ...prev, reminder: undefined, updatedAt: Date.now() } : prev));
      } else {
        setNotes((prev) =>
          prev.map((n) => (n.id === id ? { ...n, reminder: undefined, updatedAt: Date.now() } : n))
        );
      }
      showToast('已移除提醒');
    },
    [draftNote, showToast]
  );

  const handleSnoozeTo = useCallback(
    (kind: 'note' | 'todo', id: string, targetTs: number, label: string) => {
      const patchReminder = (r: NonNullable<Note['reminder']>) => ({
        ...r,
        dueAt: targetTs,
        snoozedUntil: targetTs,
        firedAt: undefined,
        completed: false,
      });

      if (kind === 'todo') {
        setTodos((prev) =>
          prev.map((t) =>
            t.id === id && t.reminder ? { ...t, reminder: patchReminder(t.reminder) } : t
          )
        );
      } else if (draftNote && draftNote.id === id) {
        setDraftNote((prev) =>
          prev && prev.reminder ? { ...prev, reminder: patchReminder(prev.reminder) } : prev
        );
      } else {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === id && n.reminder ? { ...n, reminder: patchReminder(n.reminder) } : n
          )
        );
      }
      setDueReminderRef(null);
      if (settings.soundEnabled) playSoftBellChime('fold');
      showToast(`已设为稍后提醒：${label}`);
    },
    [draftNote, settings.soundEnabled, showToast]
  );

  const handleCompleteReminder = useCallback(
    (kind: 'note' | 'todo', id: string) => {
      if (kind === 'todo') {
        setTodos((prev) =>
          prev.map((t) => {
            if (t.id !== id) return t;
            const nextCycle = t.reminder
              ? computeNextReminderTime(t.reminder.dueAt, t.reminder.repeat)
              : null;
            if (nextCycle && t.reminder) {
              return {
                ...t,
                reminder: { ...t.reminder, dueAt: nextCycle, firedAt: undefined, snoozedUntil: undefined },
                updatedAt: Date.now(),
              };
            }
            return {
              ...t,
              done: true,
              reminder: t.reminder ? { ...t.reminder, completed: true } : undefined,
              updatedAt: Date.now(),
            };
          })
        );
      } else {
        setNotes((prev) =>
          prev.map((n) => {
            if (n.id !== id || !n.reminder) return n;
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
      }
      setDueReminderRef(null);
      if (settings.soundEnabled) playSoftBellChime('check');
      showToast('提醒已完成');
    },
    [settings.soundEnabled, showToast]
  );

  const handleToggleNotifications = useCallback(
    async (nextEnabled: boolean): Promise<{ ok: boolean; message?: string }> => {
      if (!nextEnabled) {
        setSettings((s) => ({
          ...s,
          notificationsEnabled: false,
          notificationsDisabledByUser: true,
        }));
        return { ok: true, message: '已关闭系统通知（仍保留应用内响铃横幅）' };
      }

      if (typeof Notification === 'undefined') {
        setSettings((s) => ({ ...s, notificationsEnabled: false }));
        return {
          ok: false,
          message: '当前环境不支持系统通知，请从主屏图标打开后开启（当前使用应用内横幅）',
        };
      }

      // Already permanently granted — toggle ON instantly without re-prompting!
      if (Notification.permission === 'granted') {
        setSettings((s) => ({
          ...s,
          notificationsEnabled: true,
          notificationsDisabledByUser: false,
        }));
        return { ok: true, message: '系统通知已开启并永久生效' };
      }

      if (Notification.permission === 'denied') {
        setSettings((s) => ({ ...s, notificationsEnabled: false }));
        return {
          ok: false,
          message: '系统已拦截通知，请在浏览器或 iPhone 系统设置中允许通知',
        };
      }

      try {
        const perm = await Notification.requestPermission();
        const granted = perm === 'granted';
        setSettings((s) => ({
          ...s,
          notificationsEnabled: granted,
          notificationsDisabledByUser: !granted,
        }));
        return granted
          ? { ok: true, message: '已一次性授权，系统通知将永久生效' }
          : { ok: false, message: '未授予通知权限，将使用应用内铃铛横幅提醒' };
      } catch {
        return { ok: false, message: '请求通知权限失败，将使用应用内铃铛横幅' };
      }
    },
    []
  );

  const buildBackupPayload = useCallback(() => {
    return JSON.stringify(
      {
        app: 'MeowMemo',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        notes,
        todos,
      },
      null,
      2
    );
  }, [notes, todos]);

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
        if (!Array.isArray(parsed.notes) && !Array.isArray(parsed.todos)) {
          return { ok: false, message: '备份格式不正确，未找到有效数据。' };
        }
        pushUndoSnapshot(mode === 'merge' ? '合并导入备份' : '覆盖恢复备份');

        const rawNotes: Note[] = Array.isArray(parsed.notes) ? parsed.notes : [];
        const incomingTodos: TodoItem[] = Array.isArray(parsed.todos) ? [...parsed.todos] : [];
        const cleanedNotes: Note[] = [];

        // Gracefully split legacy checklist notes if importing an older backup file
        for (const n of rawNotes) {
          const list = Array.isArray(n.checklist) ? n.checklist : [];
          if (!n.trashedAt && list.length > 0 && incomingTodos.length === 0) {
            const isPureTodo = !n.content?.trim() && (!n.images || n.images.length === 0);
            list.forEach((chk, idx) => {
              if (!chk.text?.trim()) return;
              incomingTodos.push({
                id: generateId('todo'),
                text: chk.text.trim(),
                done: Boolean(chk.done),
                reminder: idx === 0 && isPureTodo ? n.reminder : undefined,
                createdAt: chk.createdAt || n.createdAt || Date.now(),
                updatedAt: n.updatedAt || Date.now(),
              });
            });
            if (!isPureTodo) cleanedNotes.push({ ...n, checklist: [] });
          } else {
            cleanedNotes.push({ ...n, checklist: [] });
          }
        }

        if (cleanedNotes.length > 0) markCreatedOnce();

        if (mode === 'replace') {
          setNotes(cleanedNotes);
          setTodos(incomingTodos);
          const firstActive = cleanedNotes.find((n) => !n.trashedAt);
          setSelectedNoteId(firstActive ? firstActive.id : null);
          return {
            ok: true,
            message: `已恢复 ${cleanedNotes.length} 页备忘、${incomingTodos.length} 条待办`,
          };
        }

        let addedNotes = 0;
        let updatedNotes = 0;
        setNotes((prev) => {
          const byId = new Map(prev.map((n) => [n.id, n]));
          for (const item of cleanedNotes) {
            const existing = byId.get(item.id);
            if (!existing) {
              byId.set(item.id, item);
              addedNotes++;
            } else if ((item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
              byId.set(item.id, item);
              updatedNotes++;
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        });

        let addedTodos = 0;
        setTodos((prev) => {
          const byId = new Map(prev.map((t) => [t.id, t]));
          for (const item of incomingTodos) {
            if (!byId.has(item.id)) {
              byId.set(item.id, item);
              addedTodos++;
            }
          }
          return Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        });

        return {
          ok: true,
          message: `合并完成：新增 ${addedNotes} 页备忘、${addedTodos} 条待办，更新 ${updatedNotes} 页`,
        };
      } catch {
        return { ok: false, message: '无法解析 JSON 内容，请确认备份文件或文本完整。' };
      }
    },
    [pushUndoSnapshot, markCreatedOnce]
  );

  const handleSelectNote = useCallback(
    (noteId: string) => {
      setDraftNote(null);
      setSelectedNoteId(noteId);
      setMobileEditorOpen(true);
      if (activeSection === 'calendar' || activeSection === 'reminders') {
        returnSectionRef.current = activeSection;
        setActiveSection('all');
      } else {
        returnSectionRef.current = null;
      }
    },
    [activeSection]
  );

  const handleSelectSection = useCallback((section: NavSection) => {
    returnSectionRef.current = null;
    setDraftNote(null);
    setActiveSection(section);
    setMobileEditorOpen(false);
  }, []);

  const resolvedReminderTarget = useMemo<ReminderTarget | null>(() => {
    if (!reminderTargetRef) return null;
    if (reminderTargetRef.kind === 'todo') {
      const t = todos.find((item) => item.id === reminderTargetRef.id);
      if (!t) return null;
      return { kind: 'todo', id: t.id, title: t.text, reminder: t.reminder };
    }
    const n =
      draftNote && draftNote.id === reminderTargetRef.id
        ? draftNote
        : notes.find((item) => item.id === reminderTargetRef.id);
    if (!n) return null;
    return { kind: 'note', id: n.id, title: getNoteDisplayTitle(n), reminder: n.reminder };
  }, [reminderTargetRef, todos, notes, draftNote]);

  const resolvedDueReminder = useMemo<ReminderTarget | null>(() => {
    if (!dueReminderRef) return null;
    if (dueReminderRef.kind === 'todo') {
      const t = todos.find((item) => item.id === dueReminderRef.id);
      if (!t) return null;
      return { kind: 'todo', id: t.id, title: t.text, reminder: t.reminder };
    }
    const n = notes.find((item) => item.id === dueReminderRef.id);
    if (!n) return null;
    return {
      kind: 'note',
      id: n.id,
      title: getNoteDisplayTitle(n) || '备忘提醒',
      reminder: n.reminder,
    };
  }, [dueReminderRef, todos, notes]);

  const exportTargetNote = useMemo(
    () => notes.find((n) => n.id === exportTargetId) ?? null,
    [notes, exportTargetId]
  );

  const toggleSidebarHandler = useCallback(() => {
    if (isNarrowViewport) setDrawerOpen((v) => !v);
    else setSidebarOpen((v) => !v);
  }, [isNarrowViewport]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell desk-backdrop">
        <a href="#main-editor" className="skip-link">
          跳至正文编辑区
        </a>

        {/* Pane 1: Calm Floating Liquid Glass Sidebar (Zero per-frame width reflow) */}
        {!isNarrowViewport && sidebarOpen && !focusMode && (
          <div className="desktop-sidebar-wrap" style={{ display: 'flex', flexShrink: 0 }}>
            <Sidebar
              activeSection={activeSection}
              counts={counts}
              onSelectSection={handleSelectSection}
              onCreateNote={() => handleCreateNote()}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </div>
        )}

        {/* Slide-over Sidebar Drawer on Compact / Tablet (120fps pure GPU translateX) */}
        <AnimatePresence>
          {drawerOpen && (
            <motion.div
              className="sheet-backdrop"
              style={{ justifyContent: 'flex-start', alignItems: 'stretch', padding: 0 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={() => setDrawerOpen(false)}
            >
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
                onClick={(e) => e.stopPropagation()}
                style={{ display: 'flex', height: '100%', willChange: 'transform' }}
              >
                <Sidebar
                  isDrawer
                  onCloseDrawer={() => setDrawerOpen(false)}
                  activeSection={activeSection}
                  counts={counts}
                  onSelectSection={handleSelectSection}
                  onCreateNote={() => handleCreateNote()}
                  onOpenSettings={() => {
                    setDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace Switch: Standalone Todo / Calendar / Pure Memos */}
        {activeSection === 'reminders' ? (
          <TasksHubView
            todos={todos}
            defaultSnoozeMinutes={settings.snoozeMinutes ?? 15}
            focusInputTick={todoInputFocusTick}
            showSidebarToggle={!sidebarOpen || isNarrowViewport}
            onToggleSidebar={toggleSidebarHandler}
            onAddTodo={handleAddTodo}
            onToggleTodo={handleToggleTodo}
            onDeleteTodo={handleDeleteTodo}
            onClearCompleted={handleClearCompletedTodos}
            onSnoozeTodoTo={(todoId, targetTs, label) =>
              handleSnoozeTo('todo', todoId, targetTs, label)
            }
            onOpenTodoReminder={(todoId) => setReminderTargetRef({ kind: 'todo', id: todoId })}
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
                hasCreatedNote={hasCreatedNote}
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
                if (returnSectionRef.current) {
                  setActiveSection(returnSectionRef.current);
                  returnSectionRef.current = null;
                }
              }}
              onConfirmCreateDraft={handleConfirmCreateDraft}
              onCancelDraft={handleCancelDraft}
              onToggleFocusMode={() => setFocusMode((v) => !v)}
              onUpdateNote={handleUpdateNote}
              onToggleFold={handleToggleFold}
              onOpenReminder={(id) => setReminderTargetRef({ kind: 'note', id })}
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

        {/* Mobile Floating Liquid Glass Bottom Tab Bar (120fps pure GPU indicator) */}
        {!mobileEditorOpen && (
          <MobileTabBar
            activeSection={activeSection}
            actionCount={counts.todoCount}
            onSelectSection={handleSelectSection}
            onCreateNote={() => {
              if (activeSection === 'reminders') {
                setTodoInputFocusTick((n) => n + 1);
              } else {
                handleCreateNote();
              }
            }}
          />
        )}

        {/* Modal Liquid Glass Sheets */}
        <ReminderSheet
          target={resolvedReminderTarget}
          snoozeMinutes={settings.snoozeMinutes ?? 15}
          notificationsEnabled={settings.notificationsEnabled}
          onChangeSnoozeMinutes={(mins) => setSettings((prev) => ({ ...prev, snoozeMinutes: mins }))}
          onToggleNotifications={handleToggleNotifications}
          onSaveReminder={handleSaveReminder}
          onSnoozeTo={handleSnoozeTo}
          onClearReminder={handleClearReminder}
          onClose={() => setReminderTargetRef(null)}
        />

        <CommandPalette
          open={commandOpen}
          notes={notes}
          todos={todos}
          onClose={() => setCommandOpen(false)}
          onSelectNote={handleSelectNote}
          onOpenTodos={() => handleSelectSection('reminders')}
          onCreateNote={() => handleCreateNote()}
          onOpenCalendar={() => handleSelectSection('calendar')}
        />

        <ExportStudioSheet
          note={exportTargetNote}
          onClose={() => setExportTargetId(null)}
        />

        <SettingsAboutSheet
          open={settingsOpen}
          settings={settings}
          noteCount={counts.all}
          todoCount={todos.length}
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onToggleNotifications={handleToggleNotifications}
          onExportBackup={handleExportBackup}
          onCopyBackupJson={handleCopyBackupJson}
          onImportBackup={handleImportBackup}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Ambient Feedback Overlays */}
        <DueReminderBanner
          target={resolvedDueReminder}
          defaultSnoozeMinutes={settings.snoozeMinutes ?? 15}
          onOpenTarget={(t) => {
            if (t.kind === 'note') handleSelectNote(t.id);
            else handleSelectSection('reminders');
            setDueReminderRef(null);
          }}
          onSnoozeTo={handleSnoozeTo}
          onComplete={handleCompleteReminder}
          onDismiss={() => setDueReminderRef(null)}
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
