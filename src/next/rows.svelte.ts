// One row of titles from Coast's server: asked for once it is on the page, and again when what it shows has changed. No looks in here.
import { api, ApiError } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';

export class Row<Answer extends { items: ShelfItem[] }> {
  answer = $state.raw<Answer>();
  /** Nothing came back, and why. */
  failed = $state('');
  busy = $state(false);
  #going?: AbortController;
  #path = '';
  /** The same path is not asked twice, unless `again`. One that is still on its way is let go for a new one. */
  async load(path: string, again = false) {
    if (path === this.#path && !again && (this.answer || this.busy)) return;
    this.#going?.abort();
    const going = this.#going = new AbortController();
    this.#path = path; this.busy = true; this.failed = '';
    try {
      const answer = await api<Answer>(path, undefined, 'GET', { signal: going.signal });
      if (!going.signal.aborted) this.answer = answer;
    } catch (cause) {
      // A row someone may not have, or that is switched off, is simply not there.
      if (!going.signal.aborted) { this.answer = undefined; this.failed = cause instanceof ApiError && [403, 404].includes(cause.status) ? '' : 'This row didn’t load.'; }
    } finally { if (this.#going === going) this.busy = false; }
  }
  stop = () => this.#going?.abort();
}
