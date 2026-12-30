// One answer of Coast's server that a page of Backstage shows, read when it opens and as often as it asks for.
import { api, ApiError } from '#lib/ui/client.js';

export class Reading<T> {
  stage = $state<'loading' | 'ready' | 'failed' | 'closed'>('loading');
  now = $state.raw<T>();
  constructor(private path: string) {}
  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    if (!quiet) this.stage = 'loading';
    try { this.now = await api<T>(this.path, undefined, 'GET'); this.stage = 'ready'; }
    catch (cause) { if (cause instanceof ApiError && cause.status === 403) this.stage = 'closed'; else if (!quiet) this.stage = 'failed'; }
  };
  /** Reads it, and again every so often for as long as someone looks. Gives back how to stop. */
  watch = (every: number, still: () => boolean = () => true) => {
    void this.load();
    const timer = setInterval(() => { if (!document.hidden && this.stage === 'ready' && still()) void this.load(true); }, every);
    return () => clearInterval(timer);
  };
}
