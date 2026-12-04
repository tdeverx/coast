import { writable } from 'svelte/store';
import type { SeasonalPreferences } from './preferences.js';

/** A settings draft belongs only to the profile and editor that opened it. */
export const seasonalPreview = writable<{ userId: string; preferences: SeasonalPreferences } | null>(null);
