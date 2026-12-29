/** The game round the pot: which titles, what went in, and what it turned into. The scene does what a hand does, and says so here. */
import { boilsAt, brew, chance, dropsOf, fateAt, least, saysOf, type Drop, type Fate, type Made } from './rules';
import type { Kettle } from './scene/kettle';
import { titles, type Watch } from './titles';

/** Three is enough for a pot, and five is all it holds. */
export const enough = 3, most = 5;
type Words = { id: string; name: string; says?: string; about?: string };
export class Play {
  step = $state<'wait' | 'pick' | 'shake' | 'throw' | 'stir' | 'pour' | 'cork' | 'pop' | 'look'>('wait');
  title = $state.raw<Watch>(); fell = $state(0); inside = $state.raw<Drop[]>([]); turns = $state(0); fate = $state.raw<Fate>({ grade: 'plain' }); boiled = $state(false); slipped = $state(false); made = $state.raw<Made>(); shelf = $state.raw<Made[]>([]);
  #scene?: Kettle; #seed = ''; #dull = 0; #seen: Record<string, number> = {}; #next = chance(`${Math.random()}`);

  start(scene: Kettle) {
    this.#scene = scene; scene.onpick = (title) => { this.title = title; this.step = 'shake'; }; scene.onfell = () => { this.fell++; };
    scene.onempty = () => { this.step = 'throw'; };
    scene.onin = (drop) => { this.inside = [...this.inside, drop]; if (this.inside.length === enough) { this.step = 'stir'; scene.ready(); } else if (this.step === 'stir' && this.turns >= least) scene.becomes(this.#now()); };
    scene.onturn = (turn) => {
      this.turns = turn; const over = turn >= boilsAt(this.#seed); this.fate = fateAt(this.#seed, turn, this.#dull); scene.heat = Math.min(1, turn / 8); scene.something = this.fate.grade !== 'plain'; if (turn >= least) void scene.stands(this.#now());
      if (over) { this.boiled = true; this.step = 'pour'; scene.becomes(this.#now()); void scene.overboil(); }
    };
    // It is settled the moment it is tipped over.
    scene.onpour = () => { this.step = 'pour'; scene.becomes(this.#now()); }; scene.onfull = () => { this.step = 'cork'; }; scene.onslip = () => { this.slipped = true; }; scene.onpop = () => { this.step = 'pop'; }; scene.onshow = () => { this.step = 'look'; this.#dull = this.made!.grade === 'plain' ? this.#dull + 1 : 0; this.shelf = [...this.shelf, this.made!]; };
    void this.#round([titles.find(({ id }) => id === 'night-ferry')!]);
  }
  #now() { return (this.made = brew(this.inside, { night: 12 + this.shelf.length, turns: this.turns, fate: this.fate })); }
  async #round(some: Watch[]) {
    this.inside = []; this.turns = 0; this.fell = 0; this.fate = { grade: 'plain' }; this.boiled = this.slipped = false; this.made = undefined; this.#seed = `${this.shelf.length} ${this.#next()}`; this.title = some.length > 1 ? undefined : some[0];
    await this.#scene!.posts(some, (title) => { const seen = this.#seen[title.id] ?? 0; return dropsOf(title, seen); }); this.step = some.length > 1 ? 'pick' : 'shake';
  }
  async keep() { if (this.step !== 'look') return; this.step = 'wait'; if (this.title) this.#seen[this.title.id] = (this.#seen[this.title.id] ?? 0) + 1; await this.#scene!.keep(); const left = titles.map((one) => ({ one, at: (this.#seen[one.id] ?? 0) * 2 + this.#next() })).sort((a, b) => a.at - b.at); await this.#round(left.slice(0, 3).map(({ one }) => one)); }

  /** For whoever would rather press a button. */
  help() { const scene = this.#scene!; if (this.step === 'pick') scene.chooseAny(); else if (this.step === 'shake') scene.shakeIt(); else if (this.step === 'throw') void scene.throwIn(enough - this.inside.length); else if (this.step === 'stir') scene.stirIt(this.turns < least ? least - this.turns + 0.1 : 1); else if (this.step === 'pour') scene.pourIt(); else if (this.step === 'cork') scene.corkIt(); }
  pour() { this.#scene?.pourIt(); }

  get words(): Words | undefined {
    const { step, title, turns, made } = this;
    if (step === 'pick') return { id: 'pick', name: 'What did you watch next?' };
    if (step === 'shake') return { id: `shake ${title?.id}`, name: `${title?.name} is over`, says: 'Grab the poster and shake it.' };
    if (step === 'throw') return { id: `throw ${this.inside.length}`, name: ['Throw something in', 'And another', 'One more'][this.inside.length] ?? '', says: this.inside.length ? undefined : 'Any three will do.' };
    if (step === 'stir') return turns < least ? { id: 'stir', name: 'Stir it', says: 'Round and round.' } : this.fate.grade !== 'plain' ? { id: `odd ${turns}`, name: 'There’s something in it', says: 'Pour it now, or stir on and lose it.' } : { id: turns > 4 ? 'wild' : 'ready', name: turns > 4 ? 'It’s getting wild' : 'You could pour it', says: turns > 4 ? 'It won’t hold much longer.' : 'Or keep stirring, and see if something turns up.' };
    if (step === 'pour') return this.boiled ? { id: 'boiled', name: 'It got away from you', says: 'Save what’s left.' } : { id: 'pour', name: 'Pour it', says: 'Pull the pot over to the bottle.' };
    if (step === 'cork') return this.slipped ? { id: 'slip', name: 'It’s holding on', says: 'Pull harder.' } : { id: 'cork', name: 'Pull the cork', says: 'Then you’ll know.' };
    if (step === 'look' && made) return { id: made.id, name: made.name, says: saysOf(made), about: { plain: made.what, rare: `Rare ${made.what.toLowerCase()}`, cursed: 'Cursed' }[made.grade] };
  }
}
