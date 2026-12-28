// The rows "Before …" outside For You: Upcoming has them between its weeks, Later has them too.
import { Asks } from '../for-you/asks';
import { keyOf, type Own } from '../for-you/spread';
import { Line } from '../for-you/visit.svelte';

/** by hand: the server names three at most */
const which: Own[] = [0, 1, 2].map((at) => ({ row: 'before', at }));
export class Befores {
  lines = $state.raw<Line[]>([]);
  /** Asked at least once, so none means there is none. */
  known = $state(false);
  /** What stands there stays until the new answer is in. Gives back what ends it. */
  load() {
    const gone = new AbortController(), asks = new Asks('', gone.signal), all = which.map((own) => new Line(keyOf(own), own, asks, []));
    void Promise.all(all.map((line) => line.load())).then(() => {
      if (gone.signal.aborted) return;
      // Nobody misses a row that did not load on a page that has others.
      this.lines = all.filter(({ filled }) => typeof filled === 'object'); this.known = true;
    });
    return () => gone.abort();
  }
}
