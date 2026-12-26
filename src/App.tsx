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
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    const first = initial.notes.find((n) => !n.trashedAt);
    return first ? first.id : null;
  });

  // Layout states
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 860px)').matches : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [boardEditingOpen, setBoardEditingOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 860px)');
    const onChange = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sheet & overlay states (strictly one modal sheet at a time per sheets.md)
  const [reminderTargetId, setReminderTargetId] = useState<string | null>(null);
  const [exportTargetId, setExportTargetId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Session unlocked private notes
  const [unlockedNoteIds, setUnlockedNoteIds] = useState<Set<string>>(() => new Set());

  // Undo & feedback states
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastHasUndo, setToastHasUndo] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  // Live due reminder banner
  const [dueReminderNoteId, setDueReminderNoteId] = useState<string | null>(null);

  // Destructive confirmation dialog (ONLY for permanent delete / empty trash)
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Persist to localStorage automatically
  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveNotebooks(notebooks);
  }, [notebooks]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Apply appearance & Dynamic Type scale tokens on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (settings.appearance === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', settings.appearance);
    }
    root.setAttribute('data-text-scale', settings.textScale);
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
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setNotes(last.snapshot);
      if (last.selectedNoteId) setSelectedNoteId(last.selectedNoteId);
      showToast(`已撤销：${last.label}`, false);
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Live Reminder Polling Engine (checks every 10 seconds)
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const due = notes.find(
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
        if (settings.soundEnabled) {
          playSoftBellChime('bell');
        }
        if (
          settings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`${APP_NAME_ZH} · 铃铛提醒`, {
              body: due.title || '你有一条到点的备忘事项',
              icon: './assets/icon-192.png',
            });
          } catch {
            // ignore platform notification restrictions
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 10000);
    return () => window.clearInterval(timer);
  }, [notes, settings.soundEnabled, settings.notificationsEnabled]);

  // Global Desktop Keyboard Shortcuts (keyboards.md)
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
        const isEditingText = tag === 'INPUT' || tag === 'TEXTAREA';
        if (!isEditingText && undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoStack.length, handleUndo]);

  // Derived Counts & Tags
  const counts = useMemo(() => {
    const active = notes.filter((n) => !n.trashedAt);
    const byNotebook: Record<string, number> = {};
    for (const n of active) {
      byNotebook[n.notebookId] = (byNotebook[n.notebookId] ?? 0) + 1;
    }
    return {
      all: active.length,
      folded: active.filter((n) => n.folded).length,
      reminders: active.filter((n) => n.reminder && !n.reminder.completed).length,
      trash: notes.filter((n) => Boolean(n.trashedAt)).length,
      byNotebook,
    };
  }, [notes]);

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      if (n.trashedAt) continue;
      for (const t of n.tags) {
        map.set(t, (map.get(t) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 14);
  }, [notes]);

  // Filtered & Sorted Notes for Current Section
  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (activeSection === 'trash') {
          if (!n.trashedAt) return false;
        } else {
          if (n.trashedAt) return false;
          if (activeTag) {
            if (!n.tags.includes(activeTag)) return false;
          } else if (activeSection === 'folded') {
            if (!n.folded) return false;
          } else if (activeSection === 'reminders') {
            if (!(n.reminder && !n.reminder.completed)) return false;
          } else if (activeSection === 'notebook' && activeNotebookId) {
            if (n.notebookId !== activeNotebookId) return false;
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
        // Folded notes stay gently pinned at top except in trash/reminders
        if (activeSection !== 'trash' && activeSection !== 'reminders') {
          if (a.folded !== b.folded) return Number(b.folded) - Number(a.folded);
        }
        if (activeSection === 'reminders') {
          return (a.reminder?.dueAt ?? Infinity) - (b.reminder?.dueAt ?? Infinity);
        }
        if (settings.sortOrder === 'created') return b.createdAt - a.createdAt;
        if (settings.sortOrder === 'title') return (a.title || '').localeCompare(b.title || '', 'zh-CN');
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, activeSection, activeNotebookId, activeTag, searchQuery, settings.sortOrder]);

  const currentSectionTitle = useMemo(() => {
    if (activeTag) return `#${activeTag}`;
    if (activeSection === 'all') return '全部备忘';
    if (activeSection === 'folded') return '折角收藏';
    if (activeSection === 'reminders') return '铃铛提醒';
    if (activeSection === 'calendar') return '情绪日历';
    if (activeSection === 'trash') return '废纸篓';
    if (activeSection === 'notebook') {
      return notebooks.find((nb) => nb.id === activeNotebookId)?.name ?? '手帐本';
    }
    return '全部备忘';
  }, [activeSection, activeNotebookId, activeTag, notebooks]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  // Actions
  const handleCreateNote = useCallback(
    (customDate?: Date) => {
      const now = customDate ? customDate.getTime() : Date.now();
      const targetNb =
        activeSection === 'notebook' && activeNotebookId
          ? activeNotebookId
          : notebooks[0]?.id ?? 'nb-daily';

      const newNote: Note = {
        id: generateId('note'),
        title: '',
        content: '',
        checklist: [],
        notebookId: targetNb,
        tags: activeTag ? [activeTag] : [],
        folded: activeSection === 'folded',
        paperTone: settings.defaultPaperTone,
        paperPattern: settings.defaultPaperPattern,
        fontStyle: 'sans',
        createdAt: now,
        updatedAt: Date.now(),
      };

      setNotes((prev) => [newNote, ...prev]);
      setSelectedNoteId(newNote.id);
      if (activeSection === 'trash' || activeSection === 'calendar') {
        setActiveSection('all');
      }
      setMobileEditorOpen(true);
      setBoardEditingOpen(true);
    },
    [activeSection, activeNotebookId, activeTag, notebooks, settings.defaultPaperTone, settings.defaultPaperPattern]
  );

  const handleUpdateNote = useCallback(
    (noteId: string, patch: Partial<Note>, recordUndo = false) => {
      if (recordUndo) pushUndoSnapshot('修改纸页内容');
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: Date.now() } : n))
      );
    },
    [pushUndoSnapshot]
  );

  const handleToggleFold = useCallback(
    (noteId: string) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, folded: !n.folded } : n))
      );
      if (settings.soundEnabled) playSoftBellChime('fold');
    },
    [settings.soundEnabled]
  );

  const handleToggleCheckItem = useCallback(
    (noteId: string, itemId: string) => {
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== noteId) return n;
          return {
            ...n,
            checklist: n.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
            updatedAt: Date.now(),
          };
        })
      );
      if (settings.soundEnabled) playSoftBellChime('check');
    },
    [settings.soundEnabled]
  );

  const handleDuplicateNote = useCallback(
    (noteId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      const now = Date.now();
      const copy: Note = {
        ...target,
        id: generateId('note'),
        title: target.title ? `${target.title}（副本）` : '无标题副本',
        reminder: undefined,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [copy, ...prev]);
      setSelectedNoteId(copy.id);
      showToast('已创建手帐副本');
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
        setBoardEditingOpen(false);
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
      showToast('已恢复到原手帐本');
    },
    [showToast]
  );

  const handlePermanentDeleteNote = useCallback(
    (noteId: string) => {
      setConfirmState({
        title: '永久删除这一页？',
        description: '删除后将无法恢复此页手帐与其中的待办清单。',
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
    setActiveTag(null);
  }, []);

  const handleDeleteNotebook = useCallback(
    (nbId: string) => {
      const fallbackId = notebooks.find((n) => n.id !== nbId)?.id ?? 'nb-daily';
      setNotes((prev) =>
        prev.map((note) => (note.notebookId === nbId ? { ...note, notebookId: fallbackId } : note))
      );
      setNotebooks((prev) => prev.filter((n) => n.id !== nbId));
      if (activeNotebookId === nbId) {
        setActiveSection('all');
        setActiveNotebookId(null);
      }
      showToast('手帐本已移除，其中纸页已安全保留');
    },
    [notebooks, activeNotebookId, showToast]
  );

  const handleSaveReminder = useCallback(
    (noteId: string, dueAt: number, repeat: RepeatCadence) => {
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
      if (settings.soundEnabled) playSoftBellChime('bell');
      showToast('金色小铃铛提醒已设定');
    },
    [settings.soundEnabled, showToast]
  );

  const handleClearReminder = useCallback(
    (noteId: string) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, reminder: undefined, updatedAt: Date.now() } : n))
      );
      showToast('已移除提醒');
    },
    [showToast]
  );

  const handleSnoozeReminder = useCallback(
    (noteId: string, minutes: number) => {
      const nextDue = Date.now() + minutes * 60000;
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId && n.reminder
            ? {
                ...n,
                reminder: { ...n.reminder, dueAt: nextDue, snoozedUntil: nextDue, firedAt: undefined },
              }
            : n
        )
      );
      setDueReminderNoteId(null);
      showToast(`已延后 ${minutes} 分钟再提醒`);
    },
    [showToast]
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
          return {
            ...n,
            reminder: { ...n.reminder, completed: true },
          };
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

  const handleExportBackup = useCallback(() => {
    const payload = {
      app: 'MeowMemo',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      notebooks,
      notes,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `MeowMemo-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    showToast('已导出本地 JSON 备份');
  }, [notebooks, notes, showToast]);

  const handleImportBackup = useCallback(
    (jsonText: string) => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!Array.isArray(parsed.notes)) {
          return { ok: false, message: '备份文件格式不正确，未找到 notes 数据。' };
        }
        pushUndoSnapshot('导入备份');
        if (Array.isArray(parsed.notebooks) && parsed.notebooks.length > 0) {
          setNotebooks(parsed.notebooks);
        }
        setNotes(parsed.notes);
        const firstActive = parsed.notes.find((n: Note) => !n.trashedAt);
        setSelectedNoteId(firstActive ? firstActive.id : null);
        return { ok: true, message: `成功恢复 ${parsed.notes.length} 页备忘记录！` };
      } catch {
        return { ok: false, message: '无法解析 JSON 文件，请确认文件完整。' };
      }
    },
    [pushUndoSnapshot]
  );

  const handleSelectNote = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setMobileEditorOpen(true);
    setBoardEditingOpen(true);
    if (activeSection === 'calendar') {
      setActiveSection('all');
    }
  }, [activeSection]);

  const handleSelectSection = useCallback((section: NavSection, nbId?: string | null) => {
    setActiveSection(section);
    setActiveNotebookId(nbId ?? null);
    setMobileEditorOpen(false);
    setBoardEditingOpen(false);
  }, []);

  const dueReminderNote = useMemo(
    () => notes.find((n) => n.id === dueReminderNoteId) ?? null,
    [notes, dueReminderNoteId]
  );

  const reminderTargetNote = useMemo(
    () => notes.find((n) => n.id === reminderTargetId) ?? null,
    [notes, reminderTargetId]
  );

  const exportTargetNote = useMemo(
    () => notes.find((n) => n.id === exportTargetId) ?? null,
    [notes, exportTargetId]
  );

  const isBoardFullGallery =
    activeSection !== 'calendar' && settings.viewMode === 'board' && !boardEditingOpen;

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell desk-backdrop">
        <a href="#main-editor" className="skip-link">
          跳至正文编辑区
        </a>

        {/* Pane 1: Collapsible Desktop Liquid Glass Sidebar (strictly hidden on <= 860px) */}
        <AnimatePresence initial={false}>
          {!isNarrowViewport && sidebarOpen && !focusMode && (
            <motion.div
              key="desktop-sidebar"
              className="desktop-sidebar-wrap"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 262, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 36 }}
              style={{ overflow: 'hidden', display: 'flex', flexShrink: 0 }}
            >
              <Sidebar
                activeSection={activeSection}
                activeNotebookId={activeNotebookId}
                activeTag={activeTag}
                notebooks={notebooks}
                counts={counts}
                allTags={allTags}
                onSelectSection={handleSelectSection}
                onSelectTag={(t) => {
                  setActiveTag(t);
                  if (t && activeSection === 'calendar') setActiveSection('all');
                }}
                onCreateNotebook={handleCreateNotebook}
                onDeleteNotebook={handleDeleteNotebook}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tablet / Mobile Slide-over Liquid Glass Sidebar Drawer */}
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
                  activeTag={activeTag}
                  notebooks={notebooks}
                  counts={counts}
                  allTags={allTags}
                  onSelectSection={handleSelectSection}
                  onSelectTag={(t) => {
                    setActiveTag(t);
                    if (t && activeSection === 'calendar') setActiveSection('all');
                  }}
                  onCreateNotebook={handleCreateNotebook}
                  onDeleteNotebook={handleDeleteNotebook}
                  onOpenSettings={() => {
                    setDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace: Either Mood Calendar OR Master-Detail Notes Workspace */}
        {activeSection === 'calendar' ? (
          <CalendarView
            notes={notes}
            showSidebarToggle={!sidebarOpen || isNarrowViewport}
            onToggleSidebar={() => {
              if (isNarrowViewport) setDrawerOpen((v) => !v);
              else setSidebarOpen((v) => !v);
            }}
            onSelectNote={handleSelectNote}
            onCreateNoteForDate={(d) => handleCreateNote(d)}
          />
        ) : (
          <>
            {/* Pane 2: Note List / Board Gallery */}
            {!focusMode && !(settings.viewMode === 'board' && boardEditingOpen) && (
              <NoteList
                title={currentSectionTitle}
                section={activeSection}
                notes={visibleNotes}
                notebooks={notebooks}
                selectedNoteId={selectedNoteId}
                searchQuery={searchQuery}
                viewMode={settings.viewMode}
                sortOrder={settings.sortOrder}
                showSidebarToggle={!sidebarOpen || isNarrowViewport || true}
                isBoardExpanded={isBoardFullGallery}
                mobileHidden={mobileEditorOpen}
                onSearchChange={setSearchQuery}
                onOpenCommandPalette={() => setCommandOpen(true)}
                onChangeViewMode={(mode) => {
                  setSettings((s) => ({ ...s, viewMode: mode }));
                  setBoardEditingOpen(false);
                }}
                onChangeSortOrder={(sort) => setSettings((s) => ({ ...s, sortOrder: sort }))}
                onSelectNote={handleSelectNote}
                onCreateNote={() => handleCreateNote()}
                onToggleFold={handleToggleFold}
                onTrashNote={handleTrashNote}
                onRestoreNote={handleRestoreNote}
                onPermanentDeleteNote={handlePermanentDeleteNote}
                onEmptyTrash={handleEmptyTrash}
                onOpenReminder={(id) => setReminderTargetId(id)}
                onToggleSidebar={() => {
                  if (isNarrowViewport) setDrawerOpen((v) => !v);
                  else setSidebarOpen((v) => !v);
                }}
              />
            )}

            {/* Pane 3: Artisanal Paper Editor Canvas */}
            {!isBoardFullGallery && (
              <NoteEditor
                note={selectedNote}
                notebooks={notebooks}
                focusMode={focusMode || (settings.viewMode === 'board' && boardEditingOpen)}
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
                  setMobileEditorOpen(false);
                  setBoardEditingOpen(false);
                }}
                onToggleFocusMode={() => {
                  if (settings.viewMode === 'board' && boardEditingOpen) {
                    setBoardEditingOpen(false);
                    setFocusMode(false);
                  } else {
                    setFocusMode((v) => !v);
                  }
                }}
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
              />
            )}
          </>
        )}

        {/* Mobile Floating Liquid Glass Bottom Tab Bar (hidden when typing inside editor) */}
        {!mobileEditorOpen && (
          <MobileTabBar
            activeSection={activeSection}
            reminderCount={counts.reminders}
            onSelectSection={(sec) => {
              setActiveTag(null);
              handleSelectSection(sec);
            }}
            onCreateNote={() => handleCreateNote()}
          />
        )}

        {/* Modal Liquid Glass Sheets (Strictly One At A Time) */}
        <ReminderSheet
          note={reminderTargetNote}
          notificationsEnabled={settings.notificationsEnabled}
          onEnableNotifications={handleEnableNotifications}
          onSaveReminder={handleSaveReminder}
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
          onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onClose={() => setSettingsOpen(false)}
        />

        {/* Ambient Feedback Overlays */}
        <DueReminderBanner
          note={dueReminderNote}
          onOpenNote={(id) => {
            handleSelectNote(id);
            setDueReminderNoteId(null);
          }}
          onSnooze={handleSnoozeReminder}
          onComplete={handleCompleteReminder}
          onDismiss={() => setDueReminderNoteId(null)}
        />

        <UndoToast
          message={toastMessage}
          canUndo={toastHasUndo && undoStack.length > 0}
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
