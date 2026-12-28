// One answer of Coast's server that a whole page is about.
import { api, ApiError } from '#lib/ui/client.js';

export class Asked<Answer> {
  answer = $state.raw<Answer>();
  /** `gone`: there is no such thing. */
  stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  #going?: AbortController;
  constructor(readonly path: string) {}
  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    this.#going?.abort();
    const { signal } = this.#going = new AbortController();
    if (!quiet) this.stage = 'loading';
    try { const answer = await api<Answer>(this.path, undefined, 'GET', { signal }); if (!signal.aborted) { this.answer = answer; this.stage = 'ready'; } }
    catch (cause) { if (!signal.aborted && !quiet) this.stage = cause instanceof ApiError && [400, 404].includes(cause.status) ? 'gone' : 'failed'; }
  };
  #first?: Promise<void>;
  /** The first answer, for whoever needs it. However many do, it is asked for once. */
  once = () => (this.#first ??= this.load());
  stop = () => this.#going?.abort();
}
