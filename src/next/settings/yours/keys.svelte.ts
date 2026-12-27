// The keys other apps have to your account. Security says how many there are, and the page of the apps holds them.
import { api, change, message } from '#lib/ui/client.js';
import { told } from '../../notes/told';
import { works, type Key } from './words';

class Keys {
  #who = '';
  #all = $state.raw<Key[]>([]);
  readonly working = $derived(works(this.#all));
  ready = $state(false);
  busy = $state(false);
  failed = $state('');
  /** The one that is losing its key. */
  taking = $state('');
  read = async (who = this.#who) => {
    if (who !== this.#who) { this.#who = who; this.#all = []; this.ready = false; }
    this.busy = true;
    try { const all = await api<Key[]>('settings/tokens', undefined, 'GET'); if (who === this.#who) { this.#all = all; this.ready = true; this.failed = ''; } } catch (cause) { this.failed = message(cause); } finally { this.busy = false; }
  };
  /** Hands back the key, this once. Throws, so the form that asked can say it. */
  make = async (name: string, scopes: string[], days: number) => { const { token } = await api<{ token: string }>('settings/tokens', { name, scopes, days }); void this.read(); return token; };
  take = async ({ id, name }: Key) => {
    const send = async () => { await change(`settings/tokens/${id}`, {}, 'DELETE'); await this.read(); };
    this.taking = id;
    try { await send(); } catch (cause) { told.failed(`Your change to ${name}`, cause, send); } finally { this.taking = ''; }
  };
}
export const keys = new Keys();
