// What to watch together, by whose evening it is: 0 is yours, 100 is theirs, and in the middle it has to be good for both. No looks in here.
import type { Pair } from './taste.svelte';

export class Evening {
  lean = $state(50);
  constructor(private pair: () => Pair) {}
  private all = $derived.by(() => { const pair = this.pair(); return pair.neither.filter(({ kind }) => kind === 'movie' || kind === 'show').map((title) => ({ title, you: pair.match(title, 'you'), them: pair.match(title, 'them') })); });
  /** In the middle whoever likes it least decides. Further out it is more and more only the one who is there. */
  order = $derived.by(() => { const far = Math.abs(this.lean - 50) / 50, mine = this.lean < 50; return this.all.map((one) => ({ ...one, worth: (1 - far) * Math.min(one.you, one.them) + far * (mine ? one.you : one.them) })).sort((a, b) => b.worth - a.worth); });
  says = $derived.by(() => { const { who } = this.pair(), { lean } = this; return lean < 20 ? 'Your evening' : lean > 80 ? `${who}’s evening` : lean < 40 ? 'A little more you' : lean > 60 ? `A little more ${who}` : 'Fair for both'; });
}
