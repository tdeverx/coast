// One answer of Coast's server that a whole page is about.
import { api, ApiError } from '#lib/ui/client.js';
import { keep, kept } from '../page/kept';

export class Asked<Answer> {
  answer = $state.raw<Answer>();
  /** `gone`: there is no such thing. */
  stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  #going?: AbortController;
  /** Whoever was here before finds it as it was, until the new answer is there. */
  constructor(readonly path: string) { const had = kept<Answer>(path); if (had !== undefined) { this.answer = had; this.stage = 'ready'; } }
  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = this.stage === 'ready') => {
    this.#going?.abort();
    const { signal } = this.#going = new AbortController();
    if (!quiet) this.stage = 'loading';
    try { const answer = await api<Answer>(this.path, undefined, 'GET', { signal }); if (!signal.aborted) { keep(this.path, answer); this.answer = answer; this.stage = 'ready'; } }
    catch (cause) { if (!signal.aborted && !quiet) this.stage = cause instanceof ApiError && [400, 404].includes(cause.status) ? 'gone' : 'failed'; }
  };
  #first?: Promise<void>;
  /** The first answer, for whoever needs it. However many do, it is asked for once. */
  once = () => (this.#first ??= this.load());
  stop = () => this.#going?.abort();
}
