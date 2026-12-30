// What Coast is at by itself right now, asked for as long as someone looks.
import type { RunningView } from '#lib/server/automations/running.server.js';
import { api } from '#lib/ui/client.js';

/** by hand: how long something has been going is said in minutes, so this is often enough, in milliseconds */
const AGAIN = 10_000;

export class Works {
  stage = $state<'loading' | 'ready' | 'failed'>('loading');
  view = $state.raw<RunningView>();
  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    if (!quiet) this.stage = 'loading';
    try { this.view = await api<RunningView>('admin/automations/running', undefined, 'GET'); this.stage = 'ready'; }
    catch { if (!quiet) this.stage = 'failed'; }
  };
  /** Reads it, and again for as long as someone looks. Gives back how to stop. */
  watch = (look: (what: Works) => void) => { look(this); const timer = setInterval(() => { if (!document.hidden) void this.load(true); }, AGAIN); return () => clearInterval(timer); };
}
