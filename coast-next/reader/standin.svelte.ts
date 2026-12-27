// Stands in for what the reader asks the live app for. `vite.config.mjs` puts it there.
import type { ReadingLocation, ReadingSessionView } from '../../src/lib/reading/model';

const kept = (id: string): ReadingLocation | null => { try { return JSON.parse(localStorage.getItem(`coast-reading-${id}`) ?? 'null') as ReadingLocation | null; } catch { return null; } };
export const reader = $state({ session: null as ReadingSessionView | null, file: null as File | null, visible: false, loading: false, rendering: false, syncing: false, unsaved: false, error: '', location: null as ReadingLocation | null });

let exit: (() => Promise<void>) | null = null;
export const setReadingExit = (to: typeof exit) => { exit = to; };
export const setReadingNavigator = () => {};
export function openBook({ id, title, kind, format, url }: { id: string; title: string; kind: 'book' | 'comic'; format: 'epub' | 'cbz'; url: string }) {
  const location = kept(id);
  // In a copy that is one file, the book is in its address, which not every page may fetch.
  const file = url.startsWith('data:') ? new File([Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (one) => one.charCodeAt(0))], `${id}.${format}`) : null;
  Object.assign(reader, { file, session: { id, workId: id, title, kind, format, url: new URL(url, window.location.href).href, edition: '', location, source: 'local' }, location, visible: true, error: '' });
}
export async function hideReading() { await exit?.().catch(() => {}); reader.visible = false; }
export async function closeReading() { await hideReading(); reader.session = null; reader.location = null; }
export async function recordReading(location: ReadingLocation) { try { localStorage.setItem(`coast-reading-${reader.session?.id}`, JSON.stringify(location)); } catch { /* It starts at the front next time. */ } return true; }
export const retryReadingSave = async () => {}, touchReadingSession = async () => {}, publishReading = () => {}, sharedReaderRendered = () => {}, watchReading = () => undefined;

// Nobody reads along here.
export const syncedPlayer = { room: null }, canControlPlayback = () => true, isSyncHost = () => false, leaveSynced = async () => {}, syncedCommand = async () => {}, setPlaybackMuted = () => {};
export const page = { data: {} };

export class ApiError extends Error { status = 0; }
export const message = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)), isFeatureDisabled = () => false;
export const told = { say: () => {}, failed: (what: string, cause: unknown) => console.error(what, cause) };
