// Looking for something in Activity, or in what Backstage did: what it is about, which kind of media, and when. It is only set while that is open, so whoever comes back sees all of it. No looks in here.
import { page } from '$app/state';
import { hasMedia } from '../media';
import { changed, type Choice, type Narrow } from '../narrow';
import type { History, Side } from './history.svelte';

const abouts: Record<Side, Choice[]> = {
  activity: [{ value: '', label: 'Everything' }, { value: 'social', label: 'Friends' }, { value: 'requests', label: 'Requests' }, { value: 'system', label: 'Everything else', short: 'the rest' }],
  backstage: [{ value: '', label: 'Everything' }, { value: 'requests', label: 'Requests and reports' }, { value: 'system', label: 'The server' }],
};
const media: Choice[] = [{ value: 'screen', label: 'Movies and shows' }, { value: 'music', label: 'Music' }, { value: 'reading', label: 'Books and comics' }, { value: 'game', label: 'Games' }];
const times: Choice[] = [{ value: '', label: 'Any time' }, { value: 'week', label: 'The last week' }, { value: 'month', label: 'The last month' }];
const plain = { segment: '', category: '', period: '' };

export class Looking {
  #said = $state.raw(plain);
  constructor(private told: () => History | undefined, private side: () => Side | undefined) {}
  readonly narrow = $derived.by((): Narrow => {
    const { segment, category, period } = this.#said, kinds = media.filter(({ value }) => hasMedia(page.data, value));
    return { clear: this.clear, settings: [
      { key: 'segment', label: 'About', icon: 'bell', value: segment, choices: abouts[this.side() ?? 'activity'], set: this.#set('segment') },
      ...(kinds.length > 1 ? [{ key: 'category', label: 'Kind', icon: 'film' as const, value: category, choices: [{ value: '', label: 'Everything' }, ...kinds], set: this.#set('category') }] : []),
      { key: 'period', label: 'When', icon: 'calendar', value: period, choices: times, set: this.#set('period') },
    ] };
  });
  readonly on = $derived.by(() => changed(this.narrow.settings).length > 0);
  /** What is looked for, as one word. */
  readonly what = $derived.by(() => Object.values(this.#said).join(' '));
  #set = (key: keyof typeof plain) => (value: string) => this.#say({ ...this.#said, [key]: value });
  #say(said: typeof plain) {
    this.#said = said;
    const side = this.side(), asks = Object.fromEntries(Object.entries(said).filter(([, value]) => value));
    // Someone who asks to be your friend is not about a title.
    if (side) this.told()?.seek(side, Object.keys(asks).length ? asks : undefined, !said.category && (!said.segment || said.segment === 'social') && !said.period);
  }
  clear = () => { if (this.#said !== plain) this.#say(plain); };
  again = () => this.#say(this.#said);
}
