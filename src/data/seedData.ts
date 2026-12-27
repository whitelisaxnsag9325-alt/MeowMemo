import { AppSettings, Note, TodoItem } from '../types/memo';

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

// Start completely clean with zero initial/demo notes or todos
export function createSeedNotes(): Note[] {
  return [];
}

export function createSeedTodos(): TodoItem[] {
  return [];
}
