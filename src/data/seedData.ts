import { AppSettings, Notebook, Note } from '../types/memo';

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: 'system',
  textScale: 'standard',
  soundEnabled: true,
  notificationsEnabled: false,
  defaultPaperTone: 'cream',
  defaultPaperPattern: 'plain',
  viewMode: 'list',
  sortOrder: 'updated',
  showCoilBinding: false,
  snoozeMinutes: 15,
};

export const LEGACY_SEED_NOTE_IDS = new Set([
  'note-welcome',
  'note-weekend',
  'note-rain-evening',
  'note-reading-hara',
  'note-cat-care',
]);

export function createSeedNotebooks(): Notebook[] {
  const now = Date.now();
  return [
    { id: 'nb-daily', name: '日常', icon: 'sparkles', createdAt: now - 4 },
    { id: 'nb-todo', name: '清单', icon: 'check', createdAt: now - 3 },
    { id: 'nb-diary', name: '随笔', icon: 'heart', createdAt: now - 2 },
  ];
}

// Start completely clean with zero initial/demo notes
export function createSeedNotes(): Note[] {
  return [];
}
