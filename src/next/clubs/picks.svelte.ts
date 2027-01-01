// What a press on a title does while something is picked for a club. In a new one it only goes in or out. In one that is there it is suggested or begun at once.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Finder } from '../search/finder';
import { shownOf } from '../titles';
import type { Adding } from './adding.svelte';
import type { Clubs } from './all.svelte';
import { workOf } from './far';

export class Picks implements Pick<Finder, 'has' | 'pick'> {
  constructor(private clubs: Clubs, private adding: Adding) {}
  #club = () => (this.adding.of ? this.clubs.page(this.adding.of) : undefined);
  /** What the club is on already, or what someone suggested. */
  on = (title: ShelfItem) => !!this.#club()?.rounds.some((one) => workOf(one.title) === workOf(title));
  idea = (title: ShelfItem) => this.#club()?.ideas.find((one) => workOf(one.title) === workOf(title));
  has = (title: ShelfItem) => (this.adding.as === 'new' ? this.adding.has(title) : this.on(title) || this.adding.as === 'suggest' && !!this.idea(title)?.voted);
  pick = (title: ShelfItem, name = shownOf(title).name): string | undefined => {
    const { adding, clubs } = this, { of } = adding;
    if (adding.as === 'new' || !of) { adding.flips(title); return adding.has(title) ? `${name} is in` : `${name} is out`; }
    if (this.on(title)) return `You are on ${name} already`;
    if (adding.as === 'begin') { void clubs.tell(of, { action: 'begin', workId: workOf(title) }, 'Beginning it'); return `You begin ${name}`; }
    const idea = this.idea(title);
    if (idea?.voted) { void clubs.tell(of, idea.by.mine ? { action: 'withdraw', idea: idea.id } : { action: 'vote', idea: idea.id, on: false }, 'Taking that back'); return `${name} is out`; }
    const why = adding.why.trim();
    void clubs.tell(of, { action: 'suggest', workId: workOf(title), why: why || null }, 'Suggesting it').then((done) => { if (done && adding.why.trim() === why) adding.why = ''; });
    return `${name} is suggested`;
  };
}
