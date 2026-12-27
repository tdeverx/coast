// The invites you sent yourself, as Coast keeps them. A link is only handed back once, when it is made.
import { invitePath } from '#lib/auth/invites.js';
import { api, message } from '#lib/ui/client.js';
import { told } from '../../notes/told';
import type { Allowed, Mine, Sent } from './sending';

export class Invites {
  items = $state.raw<Mine[]>([]);
  next = $state<string | null>(null);
  allowed = $state.raw<Allowed>({ grant: null, request: null });
  ready = $state(false);
  busy = $state(false);
  failed = $state('');
  /** The one that is being taken back. */
  taking = $state('');
  #turn = 0;
  /** From the start, or what comes `after` the last one. */
  read = async (after?: string) => {
    const turn = ++this.#turn;
    this.busy = true;
    try {
      const { items, next, grant, request, letters } = await api<Sent>(`member-invites${after ? `?${new URLSearchParams({ before: after })}` : ''}`, undefined, 'GET');
      if (turn !== this.#turn) return;
      this.items = after ? [...this.items, ...items] : items; this.next = next; this.allowed = { grant, request, letters }; this.ready = true; this.failed = '';
    } catch (cause) { if (turn === this.#turn) this.failed = message(cause); }
    finally { if (turn === this.#turn) this.busy = false; }
  };
  /** Hands back the link. This and `ask` throw, so the form that asked can say it. */
  make = async (label: string, email?: string) => { const { code } = await api<{ code: string }>('member-invites', { label, ...(email && { email }) }); void this.read(); return location.origin + invitePath(code, true); };
  ask = async (note: string) => { await api('member-invites/request', { note }); await this.read(); };
  back = async ({ id }: Mine) => {
    const send = async () => { await api(`member-invites/${id}`, undefined, 'DELETE'); await this.read(); };
    this.taking = id;
    try { await send(); } catch (cause) { told.failed('Taking it back', cause, send); } finally { this.taking = ''; }
  };
}
