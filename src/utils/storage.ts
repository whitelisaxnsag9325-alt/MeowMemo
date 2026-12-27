import { APP_VERSION, AppSettings, Note, RepeatCadence, TodoItem } from '../types/memo';
import {
  createSeedNotes,
  createSeedTodos,
  DEFAULT_SETTINGS,
  LEGACY_SEED_NOTE_IDS,
} from '../data/seedData';

const STORAGE_KEYS = {
  notes: 'meowmemo_notes_v1',
  todos: 'meowmemo_todos_v1',
  settings: 'meowmemo_settings_v1',
  initialized: 'meowmemo_initialized_v1',
  emptySlateMigrated: 'meowmemo_empty_slate_v1004',
  splitTodoMigrated: 'meowmemo_split_todo_v1007',
  hasCreatedNote: 'meowmemo_has_created_v1',
};

export function loadHasCreatedNote(existingNotes: Note[]): boolean {
  try {
    if (localStorage.getItem(STORAGE_KEYS.hasCreatedNote) === '1') return true;
    if (existingNotes.length > 0) {
      localStorage.setItem(STORAGE_KEYS.hasCreatedNote, '1');
      return true;
    }
    return false;
  } catch {
    return existingNotes.length > 0;
  }
}

export function markHasCreatedNote(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.hasCreatedNote, '1');
  } catch {
    // ignore
  }
}

export function getNoteDisplayTitle(note: Note): string {
  if (note.title.trim()) return note.title.trim();
  const firstLine = note.content
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean);
  if (firstLine) return firstLine.slice(0, 36);
  const firstCheck = note.checklist.find((c) => c.text.trim())?.text.trim();
  if (firstCheck) return firstCheck.slice(0, 36);
  return '';
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadInitialData(): {
  notes: Note[];
  todos: TodoItem[];
  settings: AppSettings;
} {
  try {
    const initialized = localStorage.getItem(STORAGE_KEYS.initialized);
    if (!initialized) {
      const notes = createSeedNotes();
      const todos = createSeedTodos();
      const settings = { ...DEFAULT_SETTINGS };
      saveNotes(notes);
      saveTodos(todos);
      saveSettings(settings);
      localStorage.setItem(STORAGE_KEYS.initialized, APP_VERSION);
      localStorage.setItem(STORAGE_KEYS.emptySlateMigrated, '1');
      localStorage.setItem(STORAGE_KEYS.splitTodoMigrated, '1');
      return { notes, todos, settings };
    }

    const rawNotes = localStorage.getItem(STORAGE_KEYS.notes);
    const rawTodos = localStorage.getItem(STORAGE_KEYS.todos);
    const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);

    let notes: Note[] = rawNotes ? JSON.parse(rawNotes) : [];
    let todos: TodoItem[] = rawTodos ? JSON.parse(rawTodos) : [];
    let settings: AppSettings = rawSettings
      ? { ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) }
      : { ...DEFAULT_SETTINGS };

    // One-time clean migration (v1.0.0.4): remove old demo seed notes
    if (!localStorage.getItem(STORAGE_KEYS.emptySlateMigrated)) {
      notes = notes.filter((n) => !LEGACY_SEED_NOTE_IDS.has(n.id));
      settings = {
        ...settings,
        showCoilBinding: false,
        defaultPaperPattern: 'plain',
      };
      localStorage.setItem(STORAGE_KEYS.emptySlateMigrated, '1');
    }

    // One-time clean split migration (v1.0.0.7): cleanly separate legacy note checklists into standalone todos[]
    if (!localStorage.getItem(STORAGE_KEYS.splitTodoMigrated)) {
      const migratedTodos: TodoItem[] = [];
      const cleanedNotes: Note[] = [];

      for (const note of notes) {
        const list = Array.isArray(note.checklist) ? note.checklist : [];
        if (!note.trashedAt && list.length > 0) {
          const isPureTodoNote = !note.content?.trim() && (!note.images || note.images.length === 0);
          list.forEach((chk, idx) => {
            if (!chk.text?.trim()) return;
            migratedTodos.push({
              id: generateId('todo'),
              text: chk.text.trim(),
              done: Boolean(chk.done),
              reminder: idx === 0 && isPureTodoNote ? note.reminder : undefined,
              createdAt: chk.createdAt || note.createdAt || Date.now(),
              updatedAt: note.updatedAt || Date.now(),
            });
          });
          if (!isPureTodoNote) {
            cleanedNotes.push({ ...note, checklist: [] });
          }
        } else {
          cleanedNotes.push({ ...note, checklist: [] });
        }
      }

      if (migratedTodos.length > 0) {
        todos = [...migratedTodos, ...todos];
      }
      notes = cleanedNotes;
      saveNotes(notes);
      saveTodos(todos);
      saveSettings(settings);
      localStorage.setItem(STORAGE_KEYS.splitTodoMigrated, '1');
    }

    return { notes, todos, settings };
  } catch {
    return {
      notes: createSeedNotes(),
      todos: createSeedTodos(),
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function saveNotes(notes: Note[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  } catch {
    // Storage quota exceeded - silently handled
  }
}

export function saveTodos(todos: TodoItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.todos, JSON.stringify(todos));
  } catch {
    // ignore
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function hashPasscode(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`meowmemo-salt-v1:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback simple hash for non-secure contexts
  let hash = 5381;
  for (let i = 0; i < data.length; i++) {
    hash = (hash * 33) ^ data[i];
  }
  return (hash >>> 0).toString(16);
}

export function computeNextReminderTime(currentDueAt: number, repeat: RepeatCadence): number | null {
  if (repeat === 'none') return null;
  const date = new Date(currentDueAt);
  const now = Date.now();
  do {
    if (repeat === 'daily') {
      date.setDate(date.getDate() + 1);
    } else if (repeat === 'weekly') {
      date.setDate(date.getDate() + 7);
    } else if (repeat === 'monthly') {
      date.setMonth(date.getMonth() + 1);
    }
  } while (date.getTime() <= now);
  return date.getTime();
}

export function formatRelativeDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1 && diffMs >= 0) return '刚刚';
  if (diffMin < 60 && diffMs >= 0) return `${diffMin} 分钟前`;

  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  if (isSameDay) return `今天 ${hh}:${mm}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return `昨天 ${hh}:${mm}`;

  const month = date.getMonth() + 1;
  const day = date.getDate();
  if (date.getFullYear() === now.getFullYear()) {
    return `${month}月${day}日`;
  }
  return `${date.getFullYear()}/${month}/${day}`;
}

export function formatReminderTime(dueAt: number): { text: string; overdue: boolean; soon: boolean } {
  const now = Date.now();
  const diff = dueAt - now;
  const date = new Date(dueAt);
  const nowDate = new Date(now);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  const overdue = diff < -30000;
  const soon = diff >= -30000 && diff <= 3600000;

  const isToday =
    date.getFullYear() === nowDate.getFullYear() &&
    date.getMonth() === nowDate.getMonth() &&
    date.getDate() === nowDate.getDate();

  const tomorrow = new Date(nowDate);
  tomorrow.setDate(nowDate.getDate() + 1);
  const isTomorrow =
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate();

  if (isToday) return { text: `今天 ${hh}:${mm}`, overdue, soon };
  if (isTomorrow) return { text: `明天 ${hh}:${mm}`, overdue, soon };

  return {
    text: `${date.getMonth() + 1}月${date.getDate()}日 ${hh}:${mm}`,
    overdue,
    soon,
  };
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function playSoftBellChime(kind: 'bell' | 'check' | 'fold' = 'bell'): void {
  // Schedule outside the synchronous click handler so UI updates paint with 0ms delay
  requestAnimationFrame(() => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;

      if (kind === 'check') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (kind === 'fold') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      } else {
        const freqs = [1046.5, 1567.98];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + idx * 0.14;
          osc.frequency.setValueAtTime(f, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.75);
        });
      }
    } catch {
      // Ignore autoplay or WebAudio restrictions cleanly
    }
  });
}

export function noteToMarkdown(note: Note, notebookName?: string): string {
  const lines: string[] = [];
  lines.push(`# ${note.title || '无标题备忘'}`);
  lines.push('');
  const metaParts: string[] = [];
  metaParts.push(`日期：${new Date(note.createdAt).toLocaleString('zh-CN')}`);
  if (notebookName) metaParts.push(`手帐本：${notebookName}`);
  if (note.tags.length > 0) metaParts.push(`标签：${note.tags.map((t) => `#${t}`).join(' ')}`);
  lines.push(`> ${metaParts.join(' · ')}`);
  lines.push('');

  if (note.content.trim()) {
    lines.push(note.content.trim());
    lines.push('');
  }

  if (note.checklist.length > 0) {
    lines.push('## 待办清单');
    lines.push('');
    for (const item of note.checklist) {
      lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
    }
    lines.push('');
  }

  lines.push('---');
  lines.push(`*导出自 喵喵备忘 MeowMemo v${APP_VERSION}*`);
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
