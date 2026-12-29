// Who watches, listens or reads right now, and who did lately, as Coast last saw it on its servers.
import type { Face } from 'coastal';
import type { StreamsSnapshot } from '#lib/application/streams.server.js';
import { api } from '#lib/ui/client.js';
import { told } from '../../notes/told';

export type Stream = StreamsSnapshot['streams'][number];
/** Who it is, with a picture where they show one. */
export const faceOf = ({ actor }: Stream): Face => ({ name: actor.username, art: actor.avatar ?? undefined });
/** On what, and how it gets there. */
export const wayOf = ({ client, device, server }: Stream) => [device ?? client, server].filter(Boolean).join(', ');

/** by hand: what is said of a line goes stale this fast, in milliseconds */
const AGAIN = 15_000;

class Lately {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  all = $state.raw<Stream[]>([]);
  /** Servers Coast can't be sure about, and why. */
  issues = $state.raw<StreamsSnapshot['issues']>([]);
  next = $state<string | null>(null);
  busy = $state(false);
  constructor(private view: 'now' | 'history') {}
  #ask = (before?: string) => api<StreamsSnapshot>(`providers/streams?${new URLSearchParams({ view: this.view, ...(before && { before }) })}`, undefined, 'GET');
  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    if (!quiet) this.stage = 'loading';
    try { const { streams, issues, nextCursor } = await this.#ask(); this.all = streams; this.issues = issues; this.next = nextCursor; this.stage = 'ready'; }
    catch { if (!quiet) this.stage = 'failed'; }
  };
  more = async () => {
    if (!this.next || this.busy) return;
    this.busy = true;
    try { const { streams, nextCursor } = await this.#ask(this.next); this.all = [...this.all, ...streams]; this.next = nextCursor; } catch (cause) { told.failed('The rest', cause); } finally { this.busy = false; }
  };
}
export class Watching {
  readonly now = new Lately('now');
  readonly before = new Lately('history');
  /** Whose lines are open. */
  open = $state<string>();
  /** Reads who watches, and again for as long as someone looks. Gives back how to stop. */
  watch = (look: (what: Lately) => void) => { look(this.now); const timer = setInterval(() => { if (!document.hidden) void this.now.load(true); }, AGAIN); return () => clearInterval(timer); };
}
