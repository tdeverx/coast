// Your accounts elsewhere: which there are and how they are, and the settings of one of them. A setting is saved by itself, one after the other, like your own settings.
import type { ProjectionConfig } from '#lib/collection/projection.server.js';
import { initialTraktSync, type TraktSync } from '#lib/providers/trakt/access.js';
import { page } from '$app/state';
import { api, change, message, refreshAfterChange } from '#lib/ui/client.js';
import { asker } from '../../ask.svelte';
import { told } from '../../notes/told';
import type { Setting, Value } from '../kinds';
import { needs, same, type Sets } from '../sets';
import { collected, collectionOf, entries, inCollection, isOn, previewed, read, settingsOf, start, syncOf, synced, waits, write, type Differs, type Kept, type Login, type Preview, type Saved } from './service';
import { safe } from './safety.svelte';

export class Accounts {
  providers = $state.raw<Login[]>([]);
  /** What they do not agree on. */
  differs = $state.raw<Differs[]>([]);
  /** Coast answered at least once. */
  ready = $state(false);
  failed = $state('');
  busy = $state(false);
  readonly all = $derived(entries(this.providers));
  #reading: AbortController | undefined;
  read = async () => {
    this.#reading?.abort();
    const mine = (this.#reading = new AbortController()), { signal } = mine;
    this.busy = true;
    try {
      const [providers, differs] = await Promise.all([api<Login[]>('providers', undefined, 'GET', { signal }), api<Differs[]>('conflicts', undefined, 'GET', { signal })]);
      if (signal.aborted) return;
      this.providers = providers; this.differs = differs; this.ready = true; this.failed = '';
    } catch (cause) { if (!signal.aborted) this.failed = message(cause); }
    finally { if (this.#reading === mine) this.busy = false; }
  };
  stop = () => { this.#reading?.abort(); };
  /** Coast's word or theirs, everywhere. */
  settle = async (one: Differs, decision: 'accepted' | 'ignored') => {
    const send = async () => { await change(`conflicts/${one.id}`, { decision }); this.differs = this.differs.filter(({ id }) => id !== one.id); };
    try { await send(); } catch (cause) { told.failed('Your choice', cause, send); }
  };
}

/** What one account does. Before it is connected only Trakt has something to choose, which then goes along when it is. */
export class Does implements Sets {
  #kept = $state.raw<Kept>({});
  #login = $state.raw<Login>();
  /** The collection on Trakt as someone is setting it up. It counts once they have seen what it changes. */
  collection = $state.raw<ProjectionConfig>(collectionOf({}));
  /** The setting Coast is looking something up for. */
  asking = $state<string>();
  #last: Promise<void> = Promise.resolve();
  #waits = 0;
  /** `again` reads the accounts anew. */
  constructor(private again: () => Promise<void>) {}

  /** What Coast says about it now. What is still being saved is not taken back by it. */
  take(login: Login) {
    if (this.#waits && login.id === this.#login?.id) return;
    const before = this.#login, now = login.connection, moved = before?.id !== login.id || before.connection?.accountGeneration !== now?.accountGeneration || before.connection?.status !== now?.status;
    this.#login = login;
    // What someone picked before connecting stays while they are still there.
    if (!isOn(login) && !moved) return;
    this.#kept = login.provider === 'trakt' && !isOn(login) && !now?.username ? { traktSync: initialTraktSync() } : now?.settings ?? {};
    const collection = collectionOf(now?.settings ?? {});
    if (moved || JSON.stringify(collectionOf(before?.connection?.settings ?? {})) !== JSON.stringify(collection)) this.collection = collection;
  }
  get sync(): TraktSync { return syncOf(this.#kept); }
  /** Someone's history waits for their yes. */
  get waiting() { return isOn(this.#login) && waits(this.#login!.provider, this.#kept); }
  /** The collection goes to Trakt at all. */
  get collects() { return isOn(this.#login) && this.sync.export.collection; }

  value = (setting: Setting) => (inCollection(setting) ? read(setting, { collectionProjection: this.collection }) : read(setting, this.#kept));
  off = (setting: Setting) => {
    if (!inCollection(setting)) return !!this.asking || needs(this, settingsOf(this.#login), setting);
    const { enabled, source, availableOnly } = this.collection;
    return setting.id !== 'trakt-keeps' && (!enabled || (setting.id === 'trakt-there' && source === 'server') || (setting.id === 'trakt-servers' && source !== 'server' && !availableOnly));
  };
  changed = (setting: Setting) => !same(this.value(setting), start(setting));
  back = (setting: Setting) => this.set(setting, start(setting));
  of = (settings: Setting[]) => settings;
  options = (setting: Setting) => (setting.id === 'trakt-servers' ? [{ value: 'dynamic', label: 'All of them' }, { value: 'fixed', label: 'Only some' }] : undefined);

  set = (setting: Setting, value: Value) => {
    if (inCollection(setting)) { this.collection = collected(setting, value, this.collection); return; }
    const connection = this.#login?.connection;
    if (!isOn(this.#login) || !connection) { this.#kept = { ...this.#kept, traktSync: synced(setting, value, this.#kept) }; return; }
    const saved = write(setting, value, this.#kept, connection);
    if (saved.asks) void this.#ask(setting, value); else if (saved.proves) void this.#prove(() => this.#send(setting, value, saved)); else this.#send(setting, value, saved);
  };
  #send(setting: Setting, value: Value, saved: Saved) {
    const before = this.#kept, { id } = this.#login!;
    this.#kept = saved.kept;
    this.#waits += 1;
    this.#last = this.#last.then(() => api(saved.path, saved.body)).then(() => { void refreshAfterChange('providers').catch(() => {}); }, (cause) => {
      if (this.#login?.id === id && this.#waits === 1) this.#kept = before;
      if (saved.proves && safe.unproved(cause, () => this.set(setting, value))) return;
      told.failed(setting.label, cause, async () => { const connection = this.#login?.connection; if (this.#login?.id !== id || !connection) return false; const next = write(setting, value, this.#kept, connection); if (next.asks) { await this.#ask(setting, value); return false; } await api(next.path, next.body); await this.again(); });
    }).finally(() => {
      this.#waits -= 1;
      // What Coast says now, so that the list and this page read the same, also after something that did not work.
      if (!this.#waits) void this.again();
    });
  }
  /** Goes on once it is certain who this is. */
  async #prove(run: () => void) { await safe.read(page.data.user?.id ?? ''); safe.prove(run); }
  /** Shows what it does with all they ever watched, and sends it once they say yes. */
  async #ask(setting: Setting, value: Value) {
    if (this.asking) return;
    this.asking = setting.id;
    try {
      await this.#last;
      const { provider, name, connection } = this.#login!, { id, accountGeneration } = connection!;
      const preview = await api<Preview>(`providers/${id}/history-preview`, { accountGeneration });
      asker.now = { title: `Send your history to ${preview.destination} on ${name}?`, message: previewed(provider, preview), yes: 'Send', run: () => {
        // Asked about this account. Someone else signed in there since is not who said yes.
        if (this.#login?.connection?.accountGeneration !== accountGeneration) return;
        const saved = write(setting, value, this.#kept, this.#login.connection);
        this.#send(setting, value, { ...saved, body: { ...saved.body, previewId: preview.id }, kept: { ...saved.kept, historyApproved: true } });
      } };
    } catch (cause) { told.failed(setting.label, cause, () => { void this.#ask(setting, value); return false; }); }
    finally { this.asking = undefined; }
  }
}
