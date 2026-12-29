import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  ArrowUpDown,
  LayoutGrid,
  List,
  PanelLeft,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AppSettings,
  NavView,
  PlatformIconKey,
  PlatformMeta,
  ProjectItem,
  SortOrder,
  UndoEntry,
} from './types/project';
import { BUILTIN_PLATFORMS, findPlatform, getAllPlatforms } from './data/platforms';
import {
  buildBackupPayload,
  copyTextToClipboard,
  downloadTextFile,
  generateId,
  loadVaultData,
  parseBackupPayload,
  playSoftFeedbackTone,
  saveCustomPlatforms,
  saveProjects,
  saveSettings,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { MobileTabBar } from './components/MobileTabBar';
import { ProjectCard } from './components/ProjectCard';
import { SwipeableProjectRow } from './components/SwipeableProjectRow';
import { ProjectDraftPayload, ProjectFormSheet } from './components/ProjectFormSheet';
import { PlatformsOverview } from './components/PlatformsOverview';
import { PlatformManagerSheet } from './components/PlatformManagerSheet';
import { SettingsAboutSheet } from './components/SettingsAboutSheet';
import { UndoToast } from './components/Overlays';
import { getPlatformVars, PlatformIcon } from './components/icons/PlatformIcons';

import { OnlineProvider } from './components/OnlineManager';
import { useDiscovery } from './utils/useDiscovery';
import { Candidate, isInstallerUrl, missing } from './utils/discovery';

const ACTIVE_VIEW_KEY = 'meowvault_active_view_v1';
const VALID_VIEWS: NavView[] = ['all', 'platforms', 'starred'];

function loadInitialView(): NavView {
  try {
    const hash = window.location.hash.replace(/^#/, '') as NavView;
    if (VALID_VIEWS.includes(hash)) return hash;
    const saved = localStorage.getItem(ACTIVE_VIEW_KEY) as NavView | null;
    if (saved && VALID_VIEWS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return 'all';
}

const SORT_LABELS: Record<SortOrder, string> = {
  updated: '最近更新',
  visited: '最近访问',
  name: '名称排序',
};

const SORT_CYCLE: SortOrder[] = ['updated', 'visited', 'name'];

export default function App() {
  const initial = useMemo(() => loadVaultData(), []);

  const [projects, setProjects] = useState<ProjectItem[]>(initial.projects);
  const discovery = useDiscovery(projects);
  const [customPlatforms, setCustomPlatforms] = useState<PlatformMeta[]>(
    initial.customPlatforms
  );
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  const [activeView, setActiveView] = useState<NavView>(loadInitialView);
  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 860px)').matches : false
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Strictly one sheet open at a time (Apple HIG sheets.md)
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [presetPlatformId, setPresetPlatformId] = useState<string | null>(null);
  const [platformManagerOpen, setPlatformManagerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [freshProjectId, setFreshProjectId] = useState<string | null>(null);
  const freshTimerRef = useRef<number | null>(null);

  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastHasUndo, setToastHasUndo] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Refs for debounced + pagehide flush
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const customPlatformsRef = useRef(customPlatforms);
  customPlatformsRef.current = customPlatforms;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const allPlatforms = useMemo(
    () => getAllPlatforms(customPlatforms),
    [customPlatforms]
  );

  // Persist active view & sync hash via replaceState (peer tabs never create back traps)
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_VIEW_KEY, activeView);
      if (!window.history.state?.mvOverlay) {
        const nextHash = `#${activeView}`;
        if (window.location.hash !== nextHash) {
          window.history.replaceState({ mvRoot: true, view: activeView }, '', nextHash);
        }
      }
    } catch {
      // ignore
    }
  }, [activeView]);

  // History interception for modals & drawer on mobile so iPhone edge-swipe back cleanly dismisses overlays
  const hasOverlayOpen = Boolean(
    isNarrowViewport && (formOpen || platformManagerOpen || settingsOpen || drawerOpen)
  );
  const overlayPushedRef = useRef(false);
  const overlayCloseRef = useRef<() => void>(() => {});
  overlayCloseRef.current = () => {
    if (formOpen) {
      setFormOpen(false);
    } else if (platformManagerOpen) {
      setPlatformManagerOpen(false);
    } else if (settingsOpen) {
      setSettingsOpen(false);
    } else if (drawerOpen) {
      setDrawerOpen(false);
    }
  };

  useEffect(() => {
    if (hasOverlayOpen && !overlayPushedRef.current) {
      overlayPushedRef.current = true;
      try {
        window.history.pushState(
          { mvOverlay: true, view: activeView },
          '',
          window.location.hash || `#${activeView}`
        );
      } catch {
        // ignore
      }
    } else if (!hasOverlayOpen && overlayPushedRef.current) {
      overlayPushedRef.current = false;
      if (window.history.state?.mvOverlay) {
        window.history.back();
      }
    }
  }, [hasOverlayOpen, activeView]);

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

  // Debounced persistence
  useEffect(() => {
    const t = window.setTimeout(() => saveProjects(projects), 120);
    return () => window.clearTimeout(t);
  }, [projects]);

  useEffect(() => {
    const t = window.setTimeout(() => saveCustomPlatforms(customPlatforms), 120);
    return () => window.clearTimeout(t);
  }, [customPlatforms]);

  useEffect(() => {
    const t = window.setTimeout(() => saveSettings(settings), 120);
    return () => window.clearTimeout(t);
  }, [settings]);

  useEffect(() => {
    const flush = () => {
      saveProjects(projectsRef.current);
      saveCustomPlatforms(customPlatformsRef.current);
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
      const themeColor = isDark ? '#101218' : '#F4F6FA';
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
    }, 4800);
  }, []);

  const pushUndoSnapshot = useCallback(
    (label: string) => {
      setUndoStack((prev) => [
        ...prev.slice(-20),
        {
          id: generateId('undo'),
          label,
          projectsSnapshot: projects,
          customPlatformsSnapshot: customPlatforms,
        },
      ]);
    },
    [projects, customPlatforms]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setProjects(last.projectsSnapshot);
      setCustomPlatforms(last.customPlatformsSnapshot);
      showToast(`已撤销：${last.label}`, false);
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeView === 'platforms') setActiveView('all');
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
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
  }, [activeView, undoStack.length, handleUndo]);

  const platformCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of projects) {
      map[p.platformId] = (map[p.platformId] ?? 0) + 1;
    }
    return map;
  }, [projects]);

  const starredCount = useMemo(
    () => projects.filter((p) => p.starred).length,
    [projects]
  );

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects
      .filter((item) => {
        if (activeView === 'starred' && !item.starred) return false;
        if (activeView === 'all' && selectedPlatformId && item.platformId !== selectedPlatformId) {
          return false;
        }
        if (!q) return true;
        const plt = findPlatform(item.platformId, customPlatforms);
        const hay = [
          item.name,
          item.url,
          item.description,
          item.secondaryLink?.label ?? '',
          item.secondaryLink?.url ?? '',
          plt.name,
          ...item.tags,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (a.starred !== b.starred) return Number(b.starred) - Number(a.starred);
        if (settings.sortOrder === 'visited') {
          const av = a.lastVisitedAt ?? 0;
          const bv = b.lastVisitedAt ?? 0;
          if (bv !== av) return bv - av;
          return b.visitCount - a.visitCount;
        }
        if (settings.sortOrder === 'name') {
          return a.name.localeCompare(b.name, 'zh-CN');
        }
        return b.updatedAt - a.updatedAt;
      });
  }, [projects, activeView, selectedPlatformId, searchQuery, customPlatforms, settings.sortOrder]);

  const selectedPlatform = useMemo(
    () => selectedPlatformId ? findPlatform(selectedPlatformId, customPlatforms) : null,
    [customPlatforms, selectedPlatformId]
  );

  // A legacy platform only needs a filter while browsing its original projects.
  const filterStripPlatforms = selectedPlatform && !allPlatforms.some((p) => p.id === selectedPlatform.id)
    ? [...allPlatforms, selectedPlatform]
    : allPlatforms;

  const viewTitle = useMemo(() => {
    if (activeView === 'platforms') return '常用平台';
    if (activeView === 'starred') return '星标常用';
    if (selectedPlatform) return selectedPlatform.name;
    return '全部项目';
  }, [activeView, selectedPlatform]);

  const markFresh = useCallback((id: string) => {
    if (freshTimerRef.current) window.clearTimeout(freshTimerRef.current);
    setFreshProjectId(id);
    freshTimerRef.current = window.setTimeout(() => setFreshProjectId(null), 500);
  }, []);

  const openAddSheet = useCallback((platformPreset?: string) => {
    setPlatformManagerOpen(false);
    setSettingsOpen(false);
    setDrawerOpen(false);
    setEditingProject(null);
    setPresetPlatformId(platformPreset ?? null);
    setFormOpen(true);
  }, []);

  const openEditSheet = useCallback((project: ProjectItem) => {
    setPlatformManagerOpen(false);
    setSettingsOpen(false);
    setDrawerOpen(false);
    setEditingProject(project);
    setPresetPlatformId(null);
    setFormOpen(true);
  }, []);

  const handleSaveProject = useCallback(
    (payload: ProjectDraftPayload, editingId?: string) => {
      const now = Date.now();
      if (editingId) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  ...payload,
                  updatedAt: now,
                }
              : p
          )
        );
        setFormOpen(false);
        setEditingProject(null);
        if (settings.soundEnabled) playSoftFeedbackTone('save');
        showToast('已保存项目修改');
      } else {
        const created: ProjectItem = {
          id: generateId('prj'),
          ...payload,
          visitCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        setProjects((prev) => [created, ...prev]);
        setFormOpen(false);
        markFresh(created.id);
        if (activeView === 'platforms') {
          setActiveView('all');
          setSelectedPlatformId(payload.platformId);
        } else if (
          activeView === 'all' &&
          selectedPlatformId &&
          selectedPlatformId !== payload.platformId
        ) {
          setSelectedPlatformId(payload.platformId);
        }
        if (settings.soundEnabled) playSoftFeedbackTone('save');
        const plt = findPlatform(payload.platformId, customPlatforms);
        showToast(`已添加到「${plt.name}」`);
      }
    },
    [
      activeView,
      selectedPlatformId,
      customPlatforms,
      settings.soundEnabled,
      markFresh,
      showToast,
    ]
  );

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      pushUndoSnapshot(`从本机移除「${target.name}」`);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setOpenSwipeId(null);
      showToast(`已从本机移除「${target.name}」`, true);
    },
    [projects, pushUndoSnapshot, showToast]
  );

  const handleToggleStar = useCallback(
    (projectId: string) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, starred: !p.starred, updatedAt: Date.now() } : p
        )
      );
      if (settings.soundEnabled) playSoftFeedbackTone('star');
    },
    [settings.soundEnabled]
  );

  const handleVisitProject = useCallback((project: ProjectItem) => {
    const now = Date.now();
    setProjects((prev) =>
      prev.map((p) =>
        p.id === project.id
          ? { ...p, visitCount: p.visitCount + 1, lastVisitedAt: now }
          : p
      )
    );
  }, []);

  const handleCopyUrl = useCallback(
    async (project: ProjectItem) => {
      const ok = await copyTextToClipboard(project.url);
      if (ok) {
        if (settings.soundEnabled) playSoftFeedbackTone('copy');
        showToast(isInstallerUrl(project.url) ? '已复制安装包下载链接' : '已复制项目网址');
      } else {
        showToast('复制失败，请手动复制网址');
      }
    },
    [settings.soundEnabled, showToast]
  );

  const handleCreateCustomPlatform = useCallback(
    (input: {
      name: string;
      description?: string;
      iconKey: PlatformIconKey;
      accentLight: string;
      accentDark: string;
    }): PlatformMeta => {
      const created: PlatformMeta = {
        id: generateId('plt'),
        name: input.name.trim(),
        description: input.description?.trim() || '自定义个人项目平台',
        iconKey: input.iconKey,
        accentLight: input.accentLight,
        accentDark: input.accentDark,
        isCustom: true,
        urlPlaceholder: 'https://example.com',
      };
      setCustomPlatforms((prev) => [...prev, created]);
      showToast(`已新增平台「${created.name}」`);
      return created;
    },
    [showToast]
  );

  const handleDeleteCustomPlatform = useCallback(
    (platformId: string) => {
      const target = customPlatforms.find((p) => p.id === platformId);
      if (!target) return;
      pushUndoSnapshot(`删除平台「${target.name}」`);
      setCustomPlatforms((prev) => prev.filter((p) => p.id !== platformId));
      setProjects((prev) =>
        prev.map((item) =>
          item.platformId === platformId ? { ...item, platformId: 'other' } : item
        )
      );
      if (selectedPlatformId === platformId) {
        setSelectedPlatformId(null);
      }
      showToast(`已删除平台「${target.name}」，旗下项目已移至其他网站`, true);
    },
    [customPlatforms, selectedPlatformId, pushUndoSnapshot, showToast]
  );

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCycleSort = useCallback(() => {
    setSettings((prev) => {
      const next =
        SORT_CYCLE[(SORT_CYCLE.indexOf(prev.sortOrder) + 1) % SORT_CYCLE.length];
      return { ...prev, sortOrder: next };
    });
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload = buildBackupPayload(projects, customPlatforms);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `meowmemo-projects-${stamp}.json`,
      JSON.stringify(payload, null, 2)
    );
    setSettings((prev) => ({ ...prev, lastBackupAt: Date.now() }));
    showToast('已导出项目库 JSON 备份');
  }, [projects, customPlatforms, showToast]);

  const handleCopyBackupJson = useCallback(async () => {
    const payload = buildBackupPayload(projects, customPlatforms);
    const ok = await copyTextToClipboard(JSON.stringify(payload));
    if (ok) {
      setSettings((prev) => ({ ...prev, lastBackupAt: Date.now() }));
    }
    return ok;
  }, [projects, customPlatforms]);

  const handleImportBackup = useCallback(
    (jsonText: string, mode: 'merge' | 'replace'): { ok: boolean; message: string } => {
      const parsed = parseBackupPayload(jsonText);
      if (!parsed.ok || !parsed.projects) {
        return { ok: false, message: parsed.error || '导入失败' };
      }

      pushUndoSnapshot(mode === 'replace' ? '覆盖恢复备份' : '合并导入备份');

      if (mode === 'replace') {
        setProjects(parsed.projects);
        setCustomPlatforms(parsed.customPlatforms ?? []);
        return {
          ok: true,
          message: `已恢复 ${parsed.projects.length} 个项目与 ${(parsed.customPlatforms ?? []).length} 个自定义平台`,
        };
      }

      // Smart merge: dedupe by id or normalized URL
      const existingIds = new Set(projects.map((p) => p.id));
      const existingUrls = new Set(projects.map((p) => p.url.toLowerCase()));
      const incomingProjects = parsed.projects.filter(
        (p) => {
          const url = p.url.toLowerCase();
          if (existingIds.has(p.id) || existingUrls.has(url)) return false;
          existingIds.add(p.id);
          existingUrls.add(url);
          return true;
        }
      );

      const existingPlatformIds = new Set(customPlatforms.map((p) => p.id));
      const incomingPlatforms = (parsed.customPlatforms ?? []).filter(
        (p) => !existingPlatformIds.has(p.id)
      );

      setProjects((prev) => [...incomingProjects, ...prev]);
      if (incomingPlatforms.length > 0) {
        setCustomPlatforms((prev) => [...prev, ...incomingPlatforms]);
      }

      return {
        ok: true,
        message: `智能合并完成：新增 ${incomingProjects.length} 个项目，跳过 ${
          parsed.projects.length - incomingProjects.length
        } 个重复项`,
      };
    },
    [projects, customPlatforms, pushUndoSnapshot]
  );

  const handleCollect = (items: Candidate[]) => {
    const additions = missing(items, projectsRef.current);
    if (!additions.length) return showToast('这些项目已在项目库中');
    const now = Date.now();
    const rows = additions.map((item): ProjectItem => ({
      ...item, id: generateId('prj'), starred: false, visitCount: 0, createdAt: now, updatedAt: now,
    }));
    pushUndoSnapshot('收录项目');
    setProjects((prev) => [...rows, ...prev]);
    showToast(`已收录 ${rows.length} 个项目`, true);
  };

  const handleSelectView = useCallback((view: NavView, platformId: string | null = null) => {
    setActiveView(view);
    setSelectedPlatformId(platformId);
    setOpenSwipeId(null);
  }, []);

  const effectiveLayout: 'grid' | 'list' = isNarrowViewport ? 'list' : settings.layoutMode;

  return (
    <MotionConfig reducedMotion="user">
      <OnlineProvider projects={projects} paired={discovery.paired} appearance={settings.appearance} scale={settings.textScale}>
      <a href="#main-workspace" className="skip-link">
        跳转到项目列表
      </a>

      <div className="app-shell desk-backdrop">
        {/* Desktop Floating Liquid Glass Sidebar */}
        <AnimatePresence initial={false}>
          {!isNarrowViewport && sidebarOpen && (
            <motion.div
              className="desktop-sidebar-wrap"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
              style={{ flexShrink: 0 }}
            >
              <Sidebar
                activeView={activeView}
                selectedPlatformId={selectedPlatformId}
                platforms={allPlatforms}
                platformCounts={platformCounts}
                totalCount={projects.length}
                starredCount={starredCount}
                onSelectView={handleSelectView}
                onAddProject={openAddSheet}
                onOpenPlatformManager={() => {
                  setFormOpen(false);
                  setSettingsOpen(false);
                  setPlatformManagerOpen(true);
                }}
                onOpenSettings={() => {
                  setFormOpen(false);
                  setPlatformManagerOpen(false);
                  setSettingsOpen(true);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Slide-Over Sidebar Drawer */}
        <AnimatePresence>
          {isNarrowViewport && drawerOpen && (
            <motion.div
              className="sheet-backdrop"
              style={{ justifyContent: 'flex-start', alignItems: 'stretch', padding: 0 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setDrawerOpen(false)}
            >
              <motion.div
                initial={{ x: -290 }}
                animate={{ x: 0 }}
                exit={{ x: -290 }}
                transition={{ type:'spring', stiffness:440, damping:40 }}
                onClick={(e) => e.stopPropagation()}
                style={{ width: 286, maxWidth: '84vw', height: '100%' }}
              >
                <Sidebar
                  isDrawer
                  onCloseDrawer={() => setDrawerOpen(false)}
                  activeView={activeView}
                  selectedPlatformId={selectedPlatformId}
                  platforms={allPlatforms}
                  platformCounts={platformCounts}
                  totalCount={projects.length}
                  starredCount={starredCount}
                  onSelectView={handleSelectView}
                  onAddProject={openAddSheet}
                  onOpenPlatformManager={() => {
                    setDrawerOpen(false);
                    setPlatformManagerOpen(true);
                  }}
                  onOpenSettings={() => {
                    setDrawerOpen(false);
                    setSettingsOpen(true);
                  }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Project Vault Workspace */}
        <main id="main-workspace" className="vault-workspace">
          {/* Top Liquid Glass Single-Row Toolbar */}
          <header className="scroll-edge-top">
            <div className={isNarrowViewport ? 'vault-toolbar compact-toolbar' : 'vault-toolbar liquid-glass'}>
              <div className="toolbar-group" style={{ minWidth: 0 }}>
                {isNarrowViewport ? (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="打开平台侧栏"
                  >
                    <img className="vault-emblem" width="38" height="38" src="./assets/icon-192.png" alt="" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={() => setSidebarOpen((v) => !v)}
                    aria-label={sidebarOpen ? '收起侧栏' : '展开侧栏'}
                    title={sidebarOpen ? '收起侧栏 (⌘\\)' : '展开侧栏 (⌘\\)'}
                  >
                    <PanelLeft size={19} strokeWidth={1.85} />
                  </button>
                )}

                <div className="toolbar-title-block">
                  {selectedPlatform && activeView === 'all' && (
                    <span
                      className="toolbar-platform-badge"
                      style={getPlatformVars(selectedPlatform)}
                    >
                      <PlatformIcon iconKey={selectedPlatform.iconKey} size={17} />
                    </span>
                  )}
                  <h1 className="vault-title" key={viewTitle}>{viewTitle}</h1>
                  {activeView !== 'platforms' && (
                    <span className="vault-count-pill tabular-nums">
                      {visibleProjects.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Desktop inline search capsule */}
              {activeView !== 'platforms' && !isNarrowViewport && (
                <div className="search-capsule toolbar-search">
                  <Search size={16} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索项目名、平台、域名或标签…"
                    aria-label="搜索个人项目"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      onClick={() => setSearchQuery('')}
                      aria-label="清除搜索"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              )}

              <div className={isNarrowViewport ? 'toolbar-group quick-tools liquid-glass' : 'toolbar-group'}>
                {activeView !== 'platforms' && (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={handleCycleSort}
                    title={`排序方式：${SORT_LABELS[settings.sortOrder]}（点击切换）`}
                    aria-label={`当前排序：${SORT_LABELS[settings.sortOrder]}，点击切换`}
                  >
                    <ArrowUpDown size={17} strokeWidth={1.85} />
                    <span className="toolbar-label-desktop">
                      {SORT_LABELS[settings.sortOrder]}
                    </span>
                  </button>
                )}

                {!isNarrowViewport && activeView !== 'platforms' && (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={() =>
                      handleUpdateSettings({
                        layoutMode: settings.layoutMode === 'grid' ? 'list' : 'grid',
                      })
                    }
                    aria-label={settings.layoutMode === 'grid' ? '切换为列表视图' : '切换为卡片网格'}
                    title={settings.layoutMode === 'grid' ? '切换为列表视图' : '切换为卡片网格'}
                  >
                    {settings.layoutMode === 'grid' ? (
                      <List size={18} strokeWidth={1.9} />
                    ) : (
                      <LayoutGrid size={18} strokeWidth={1.9} />
                    )}
                  </button>
                )}

                {!isNarrowViewport && !sidebarOpen && (
                  <button
                    type="button"
                    className="btn-prominent"
                    style={{ minHeight: 40, padding: '8px 16px', fontSize: '0.88rem' }}
                    onClick={() => openAddSheet(selectedPlatformId ?? undefined)}
                  >
                    <Plus size={17} strokeWidth={2.3} />
                    <span>添加项目</span>
                  </button>
                )}

                {isNarrowViewport && (
                  <button
                    type="button"
                    className="glass-btn"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="备份与偏好设置"
                  >
                    <Settings2 size={19} strokeWidth={1.9} />
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Scrollable Content Region */}
          <div className="vault-scroll" key={activeView}>
            <div className="vault-content-inner">
              {activeView === 'platforms' ? (
                <PlatformsOverview
                  discovery={discovery}
                  onCollect={handleCollect}
                  platforms={BUILTIN_PLATFORMS}
                  projects={projects}
                  onOpenPlatform={(pltId) => {
                    setActiveView('all');
                    setSelectedPlatformId(pltId);
                  }}
                  onAddToPlatform={(pltId) => openAddSheet(pltId)}
                  onOpenPlatformManager={() => setPlatformManagerOpen(true)}
                />
              ) : (
                <div className="ios-view-enter">
                  {/* Mobile Search Capsule */}
                  {isNarrowViewport && (
                    <div className="search-capsule mobile-search-capsule">
                      <Search size={17} style={{ color: 'var(--ink-tertiary)', flexShrink: 0 }} />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索项目、标签或网址"
                        aria-label="搜索个人项目"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          className="search-clear-btn"
                          onClick={() => setSearchQuery('')}
                          aria-label="清除搜索"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Platform Quick Filter Strip (Visible on All View) */}
                  {activeView === 'all' && (
                    <div className="platform-filter-bar" role="tablist" aria-label="按平台筛选">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selectedPlatformId === null}
                        className={`platform-filter-pill ${
                          selectedPlatformId === null ? 'is-active' : ''
                        }`}
                        onClick={() => setSelectedPlatformId(null)}
                      >
                        {selectedPlatformId === null && <motion.span layoutId="filter-active" className="filter-active" transition={{type:'spring',stiffness:510,damping:39}} />}
                        <span>全部</span>
                        <span className="filter-pill-count tabular-nums">{projects.length}</span>
                      </button>

                      {filterStripPlatforms.map((plt) => {
                        const active = selectedPlatformId === plt.id;
                        const count = platformCounts[plt.id] ?? 0;
                        return (
                          <button
                            key={plt.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            className={`platform-filter-pill ${active ? 'is-active' : ''}`}
                            style={getPlatformVars(plt)}
                            onClick={() => setSelectedPlatformId(active ? null : plt.id)}
                          >
                            {active && <motion.span layoutId="filter-active" className="filter-active" transition={{type:'spring',stiffness:510,damping:39}} />}
                            <PlatformIcon iconKey={plt.iconKey} size={15} />
                            <span>{plt.name}</span>
                            <span className="filter-pill-count tabular-nums">{count}</span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        className="platform-filter-pill is-manage" aria-label="自定义平台"
                        onClick={() => setPlatformManagerOpen(true)}
                      >
                        <SlidersHorizontal size={14} />
                        <span>自定义平台</span>
                      </button>
                    </div>
                  )}

                  {activeView === 'all' && !selectedPlatformId && !searchQuery && discovery.count > 0 && (
                    <button type="button" className="discover-notice"
                      onClick={() => {
                        handleSelectView('platforms');
                        requestAnimationFrame(() => {
                          const first = document.querySelector<HTMLDetailsElement>('.discover-list');
                          if (first) {
                            first.open = true;
                            first.scrollIntoView({ block: 'start' });
                          }
                        });
                      }}>
                      发现 {discovery.count} 个新项目
                      <span>前往收录 →</span>
                    </button>
                  )}

                  {/* Project Cards or Clean Empty State */}
                  {visibleProjects.length === 0 ? (
                    <section className="empty-vault-card" aria-label="空状态">
                      {searchQuery.trim() ? (
                        <>
                          <h2 className="empty-vault-title">没有找到匹配的项目</h2>
                          <p className="empty-vault-desc">
                            换个关键词试试，或直接添加新的项目网址。
                          </p>
                          <div className="empty-vault-actions">
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setSearchQuery('')}
                            >
                              清除搜索
                            </button>
                            <button
                              type="button"
                              className="btn-prominent"
                              onClick={() => openAddSheet(selectedPlatformId ?? undefined)}
                            >
                              <Plus size={17} />
                              <span>添加项目</span>
                            </button>
                          </div>
                        </>
                      ) : activeView === 'starred' ? (
                        <>
                          <h2 className="empty-vault-title">还没有星标常用项目</h2>
                          <p className="empty-vault-desc">
                            点亮任意项目卡片右上角的星标，即可在这里快速直达。
                          </p>
                          <div className="empty-vault-actions">
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => handleSelectView('all', null)}
                            >
                              查看全部项目
                            </button>
                          </div>
                        </>
                      ) : selectedPlatform ? (
                        <>
                          <div
                            className="empty-platform-emblem"
                            style={getPlatformVars(selectedPlatform)}
                          >
                            <PlatformIcon iconKey={selectedPlatform.iconKey} size={28} />
                          </div>
                          <h2 className="empty-vault-title">
                            {selectedPlatform.name} 暂无项目
                          </h2>
                          <p className="empty-vault-desc">{selectedPlatform.description}</p>
                          <div className="empty-vault-actions">
                            <button
                              type="button"
                              className="btn-prominent"
                              onClick={() => openAddSheet(selectedPlatform.id)}
                            >
                              <Plus size={18} />
                              <span>添加 {selectedPlatform.name} 项目</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <h2 className="empty-vault-title">开始收录你的个人项目</h2>
                          <p className="empty-vault-desc">
                            把 GitHub 和腾讯云项目放在一起，随时打开或复制网址。
                          </p>
                          <div className="empty-platform-shortcuts">
                            <button
                              type="button"
                              className="empty-platform-btn"
                              style={getPlatformVars(findPlatform('github', customPlatforms))}
                              onClick={() => openAddSheet('github')}
                            >
                              <span className="empty-shortcut-icon">
                                <PlatformIcon iconKey="github" size={20} />
                              </span>
                              <span>添加 GitHub 项目</span>
                            </button>

                            <button
                              type="button"
                              className="empty-platform-btn"
                              style={getPlatformVars(findPlatform('tencent', customPlatforms))}
                              onClick={() => openAddSheet('tencent')}
                            >
                              <span className="empty-shortcut-icon">
                                <PlatformIcon iconKey="tencent" size={20} />
                              </span>
                              <span>添加腾讯云项目</span>
                            </button>
                          </div>
                        </>
                      )}
                    </section>
                  ) : (
                    <div
                      className={
                        effectiveLayout === 'grid'
                          ? 'projects-grid'
                          : 'projects-list-stack'
                      }
                    >
                      {visibleProjects.map((project) => {
                        const platform = findPlatform(project.platformId, customPlatforms);
                        const card = (
                          <ProjectCard
                            project={project}
                            platform={platform}
                            layoutMode={effectiveLayout}
                            isFresh={freshProjectId === project.id}
                            onVisit={handleVisitProject}
                            onCopyUrl={handleCopyUrl}
                            onToggleStar={handleToggleStar}
                            onEdit={openEditSheet}
                            onDelete={handleDeleteProject}
                            onSelectPlatform={(pltId) => {
                              setActiveView('all');
                              setSelectedPlatformId(pltId);
                            }}
                          />
                        );

                        if (effectiveLayout === 'list') {
                          return (
                            <SwipeableProjectRow
                              key={project.id}
                              disabled={!isNarrowViewport}
                              isOpen={openSwipeId === project.id}
                              deleteAriaLabel={`从本机移除 ${project.name}`}
                              onOpenChange={(open) =>
                                setOpenSwipeId(open ? project.id : null)
                              }
                              onDelete={() => handleDeleteProject(project.id)}
                            >
                              {card}
                            </SwipeableProjectRow>
                          );
                        }

                        return <div key={project.id}>{card}</div>;
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Mobile Floating Liquid Glass Tab Bar + Independent Compose Action */}
        <MobileTabBar
          activeView={activeView}
          starredCount={starredCount}
          onSelectView={(view) => handleSelectView(view, null)}
          onAddProject={() => openAddSheet(selectedPlatformId ?? undefined)}
        />

        {/* Sheets (Strictly one at a time) */}
        <ProjectFormSheet
          open={formOpen}
          editingProject={editingProject}
          presetPlatformId={presetPlatformId}
          platforms={allPlatforms}
          onCreateCustomPlatform={handleCreateCustomPlatform}
          onSave={handleSaveProject}
          onDelete={handleDeleteProject}
          onClose={() => {
            setFormOpen(false);
            setEditingProject(null);
          }}
        />

        <PlatformManagerSheet
          open={platformManagerOpen}
          customPlatforms={customPlatforms}
          platformCounts={platformCounts}
          onCreateCustomPlatform={handleCreateCustomPlatform}
          onDeleteCustomPlatform={handleDeleteCustomPlatform}
          onClose={() => setPlatformManagerOpen(false)}
        />

        <SettingsAboutSheet
          open={settingsOpen}
          settings={settings}
          projectCount={projects.length}
          platformCount={allPlatforms.length}
          starredCount={starredCount}
          onUpdateSettings={handleUpdateSettings}
          onExportBackup={handleExportBackup}
          onCopyBackupJson={handleCopyBackupJson}
          onImportBackup={handleImportBackup}
          onClose={closeSettings}
        />

        <UndoToast
          message={toastMessage}
          canUndo={toastHasUndo}
          onUndo={handleUndo}
          onDismiss={() => setToastMessage(null)}
        />
      </div>
      </OnlineProvider>
    </MotionConfig>
  );
}
