// Whether this browser says what is new while Coast is closed. It is asked for here, once for everyone who wants it, and never by itself.
import type { PushState } from '#lib/push/model.js';
import { api, message } from '#lib/ui/client.js';
import { isApple } from './install';
import { here } from './install.svelte';

type Badging = Navigator & { clearAppBadge?: () => Promise<void> };
/** Kept in this browser: signing in again here goes on with it, on another device it starts anew. */
const wanted = (who: string) => `coast-push:${who}`;
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, on: boolean) => { try { if (on) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* Then it ends with this sign-in. */ } };
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** Safari may not say which it was asked with. */
const same = (key: string, now?: ArrayBuffer | null) => !now || btoa(String.fromCharCode(...new Uint8Array(now))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') === key;
const worker = async () => { await navigator.serviceWorker.register('/service-worker.js'); return navigator.serviceWorker.ready; };

class Push {
  /** `install`: an iPhone or iPad only does it for the app. `blocked`: they said no to the browser. Undefined where it can't be done, or until that is known. */
  state = $state<'install' | 'blocked' | 'off' | 'on'>();
  busy = $state(false);
  failed = $state('');
  #key: string | null = null;

  /** Looks how it stands for whoever is signed in, and goes on with what they chose here before. */
  async look(who: string) {
    if (!able()) { this.state = isApple(here()) && !here().standalone ? 'install' : undefined; return; }
    try {
      const { key } = await api<PushState>('notifications/push', undefined, 'GET');
      this.#key = key;
      if (!key) { this.state = undefined; return; }
      if (Notification.permission === 'denied') { this.state = 'blocked'; return; }
      if (read(wanted(who)) && Notification.permission === 'granted') { await this.#subscribe(); this.state = 'on'; return; }
      // Someone else had it on in this browser.
      const other = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (other) await api('notifications/push/off', { endpoint: other.endpoint });
      this.state = 'off';
    } catch { /* What was on stays on, and the next visit looks again. */ this.state ??= this.#key ? 'off' : undefined; }
  }
  /** By a press only: a browser takes the question from nothing else. */
  async set(who: string, on: boolean) {
    if (this.busy) return;
    this.busy = true; this.failed = '';
    try {
      if (on) {
        const said = await Notification.requestPermission();
        if (said !== 'granted') { this.state = said === 'denied' ? 'blocked' : 'off'; return; }
        await this.#subscribe();
      } else {
        const now = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
        if (now) await api('notifications/push/off', { endpoint: now.endpoint });
      }
      keep(wanted(who), on);
      this.state = on ? 'on' : 'off';
    } catch (cause) { this.failed = cause instanceof DOMException ? 'Your browser didn’t allow it' : message(cause); }
    finally { this.busy = false; }
  }
  async #subscribe() {
    const { pushManager } = await worker(), key = this.#key!;
    let now = await pushManager.getSubscription();
    // From before this server had another key, or from another server at this address.
    if (now && !same(key, now.options.applicationServerKey)) { await now.unsubscribe(); now = null; }
    now ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const { endpoint, keys } = now.toJSON();
    await api('notifications/push', { endpoint, keys });
  }
}
export const push = new Push();

/** Coast is open, so what its device still shows of it is done with. */
export async function settleScreen() {
  try {
    const at = await navigator.serviceWorker?.getRegistration();
    for (const one of await at?.getNotifications() ?? []) one.close();
    await (navigator as Badging).clearAppBadge?.();
  } catch { /* It leaves when they press it. */ }
}
/** What was pressed on the screen of the device opens here, where Coast is open already. */
export function onScreenPress(go: (href: string) => void) {
  const heard = ({ data }: MessageEvent) => { const to = (data as { go?: unknown } | null)?.go; if (typeof to === 'string' && to.startsWith('/')) go(to); };
  navigator.serviceWorker?.addEventListener('message', heard);
  return () => navigator.serviceWorker?.removeEventListener('message', heard);
}
