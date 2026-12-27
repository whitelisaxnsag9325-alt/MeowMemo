export const APP_VERSION = '1.0.0.8';
export const APP_NAME_ZH = '喵喵备忘';
export const APP_NAME_EN = 'MeowMemo';
export const APP_TAGLINE = 'Notepad & Reminder';

export type PaperTone = 'cream' | 'butter' | 'sakura' | 'sage' | 'mist';
export type PaperPattern = 'grid' | 'dot' | 'ruled' | 'plain';
export type FontStyle = 'sans' | 'serif' | 'mono';
export type MoodId = 'cozy' | 'joy' | 'focus' | 'dreamy' | 'grateful' | 'blue';
export type RepeatCadence = 'none' | 'daily' | 'weekly' | 'monthly';
export type NavSection = 'all' | 'folded' | 'reminders' | 'calendar' | 'trash';
export type ViewMode = 'list' | 'board';
export type SortOrder = 'updated' | 'created' | 'title';
export type AppearanceMode = 'system' | 'light' | 'dark';
export type TextScale = 'standard' | 'large' | 'xlarge';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: number;
}

export interface NoteImage {
  id: string;
  dataUrl: string;
  caption?: string;
}

export interface ReminderConfig {
  dueAt: number;
  repeat: RepeatCadence;
  firedAt?: number;
  snoozedUntil?: number;
  completed?: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  reminder?: ReminderConfig;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderTarget {
  kind: 'note' | 'todo';
  id: string;
  title: string;
  reminder?: ReminderConfig;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  notebookId?: string;
  tags: string[];
  folded: boolean;
  paperTone: PaperTone;
  paperPattern: PaperPattern;
  fontStyle: FontStyle;
  mood?: MoodId;
  reminder?: ReminderConfig;
  locked?: boolean;
  images?: NoteImage[];
  createdAt: number;
  updatedAt: number;
  trashedAt?: number;
}

export interface AppSettings {
  appearance: AppearanceMode;
  textScale: TextScale;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  notificationsDisabledByUser?: boolean;
  passcodeHash?: string;
  defaultPaperTone: PaperTone;
  defaultPaperPattern: PaperPattern;
  viewMode: ViewMode;
  sortOrder: SortOrder;
  showCoilBinding: boolean;
  snoozeMinutes: number;
  lastBackupAt?: number;
}

export interface UndoEntry {
  id: string;
  label: string;
  notesSnapshot: Note[];
  todosSnapshot: TodoItem[];
  selectedNoteId: string | null;
}

export const PAPER_TONE_META: Record<
  PaperTone,
  { label: string; swatchLight: string; swatchDark: string; desc: string }
> = {
  cream: { label: '原木米纸', swatchLight: '#FFFDF9', swatchDark: '#26201D', desc: '温润象牙手帐纸' },
  butter: { label: '奶油便签', swatchLight: '#FEF6D8', swatchDark: '#2E281C', desc: '暖黄柔软便签色' },
  sakura: { label: '樱粉花笺', swatchLight: '#FCEAE8', swatchDark: '#302123', desc: '淡雅浅樱信笺' },
  sage: { label: '青苔素纸', swatchLight: '#ECF4EC', swatchDark: '#1F2A22', desc: '沉静植物微绿' },
  mist: { label: '晨雾蓝笺', swatchLight: '#ECF2F8', swatchDark: '#1E2630', desc: '清透雨后天色' },
};

export const PAPER_PATTERN_META: Record<PaperPattern, { label: string; desc: string }> = {
  grid: { label: '方格 3.7mm', desc: '手帐经典细方格' },
  dot: { label: '微点阵', desc: '轻量自由点阵' },
  ruled: { label: '横线笺', desc: '舒适长文横线' },
  plain: { label: '素白纸', desc: '纯粹无干扰留白' },
};

export const MOOD_META: Record<MoodId, { label: string; hint: string; colorLight: string; colorDark: string }> = {
  cozy: { label: '惬意', hint: '像晒太阳打呼噜的午后', colorLight: '#B86A3B', colorDark: '#E8A577' },
  joy: { label: '元气', hint: '轻盈明亮，充满干劲', colorLight: '#C84B6E', colorDark: '#F286A5' },
  focus: { label: '专注', hint: '心流在线，思路清晰', colorLight: '#2F6F8F', colorDark: '#7AC2E6' },
  dreamy: { label: '发呆', hint: '慢下来，放空一会儿', colorLight: '#7A5EA8', colorDark: '#BCA3E6' },
  grateful: { label: '治愈', hint: '被小小瞬间温柔接住', colorLight: '#2E7D5B', colorDark: '#69CE9F' },
  blue: { label: '微倦', hint: '允许自己安静歇一歇', colorLight: '#5F6C7B', colorDark: '#A3B3C4' },
};

export const REPEAT_LABELS: Record<RepeatCadence, string> = {
  none: '仅此一次',
  daily: '每天重复',
  weekly: '每周重复',
  monthly: '每月重复',
};
