/** The game: what you have, what stands in the jar, what is on the shelf, and who is at the table. The scene only draws it. */
import { people } from '../hub/people';
import { bake, brew, chance, dropsOf, effects, rareIn, saysOf, whenOf, type Drop, type Made } from './rules';
import type { Place, World } from './scene/world';
import { titles, type Watch } from './titles';

const rare = rareIn(titles), names = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
export const guests = people.filter(({ name }) => name !== 'Morgan').map(({ id, name, face }) => ({ id, name, face: face! }));
const much = { gentle: 0.35, good: 0.65, strong: 1 };
/** What a cake is made of, in the order it is picked. */
export const roles = ['Sponge', 'Filling', 'Top'];
export const later: Partial<Record<Place, { name: string; opens: string; says: string }>> = {
  coffee: { name: 'Coffee bar', opens: 'Opens after your third party', says: 'Two things, ready at once, and only for tonight. A small push for the movie you are about to start.' },
  distillery: { name: 'Distillery', opens: 'Opens with your fifth empty bottle', says: 'What you put in the barrel stays there for a month, or a year. The longer you leave it, the rarer it gets.' },
  alchemist: { name: 'Alchemist', opens: 'Opens when you have found every ingredient', says: 'Wild potions. They also change your cards, your stickers and your home, and nobody can say how until you pour one.' },
};

export class Craft {
  place = $state<Place>('tonight');
  night = $state(12);
  have = $state.raw<Drop[]>([]);
  /** How often each title was watched. */
  seen = $state<Record<string, number>>({});
  /** The last ones that were watched. */
  over = $state.raw<Watch[]>([]);
  fresh = $state.raw<Drop[]>([]);
  /** Something is on its way, so nothing else can start. */
  busy = $state(true);
  dough = $state.raw<Drop[]>([]);
  baked = $state.raw<Made>();
  jar = $state.raw<Drop[]>([]);
  /** Nights it has stood. Undefined until it is left to stand. */
  stood = $state<number>();
  bottled = $state.raw<Made>();
  shelf = $state.raw<Made[]>([]);
  /** When something was opened, and with whom. */
  opened = $state<Record<string, string>>({});
  looks = $state(0);
  step = $state<'before' | 'on' | 'served' | 'over'>('before');
  brings = $state.raw<Made>();
  /** What comes back a little from the last time. */
  again = $state.raw<Made>();
  found = $state('');
  reactions = $state(0);
  #world?: World;

  start(world: World) {
    this.#world = world; const both = [titles.find(({ id }) => id === 'night-ferry')!, titles.find(({ id }) => id === 'emberline')!];
    this.over = both; const drops = both.flatMap((title) => dropsOf(title, 0)); for (const { id } of both) this.seen[id] = 1;
    this.have = this.fresh = drops; void world.wait(0.5).then(() => world.drops(drops)).then(() => { this.busy = false; });
  }
  go(place: Place) {
    if (place === this.place) return; const left = this.place; this.place = place; if (left === 'party' && this.step !== 'before') this.#leave();
    this.#world?.go(place); if (place === 'party') this.#lay(); if (place === 'shelf') this.look(Math.min(this.looks, Math.max(0, this.shelf.length - 1)));
  }
  #do(what: () => Promise<unknown>) { if (this.busy) return; this.busy = true; void what().finally(() => { this.busy = false; }); }
  #spend(parts: Drop[]) { const ids = parts.map(({ id }) => id); this.have = this.have.filter(({ id }) => !ids.includes(id)); this.#world?.used(ids); }

  /** What you haven't seen comes first. */
  get next() { return titles.toSorted((a, b) => (this.seen[a.id] ?? 0) - (this.seen[b.id] ?? 0)); }
  get film() { return this.showing ?? this.next[0]!; }
  showing = $state.raw<Watch>();
  /** Watching takes an evening. Here it takes a second. */
  watch(title: Watch) {
    this.#do(async () => {
      const world = this.#world!, stands = this.stood !== undefined && this.stood < 3; if (this.place !== 'brewery' || !stands) { this.place = 'tonight'; world.go('tonight'); }
      await world.night(); const drops = this.#gather(title); this.night++;
      if (stands) { const [one, ...rest] = drops as [Drop, ...Drop[]]; this.jar = [...this.jar, one]; this.stood!++; this.fresh = rest; this.have = [...this.have, ...rest]; const falls = this.place === 'brewery' ? world.into(this.jar, this.stood) : (void world.into(this.jar, this.stood), world.drops(rest)); if (this.place === 'brewery') void world.drops(rest); await falls; }
      else { this.fresh = drops; this.have = [...this.have, ...drops]; await world.drops(drops); }
    });
  }
  #gather(title: Watch) { const drops = dropsOf(title, this.seen[title.id] ?? 0); this.seen[title.id] = (this.seen[title.id] ?? 0) + 1; this.over = [title]; return drops; }

  /* The bakery. */
  pick(drop: Drop) {
    if (this.busy) return;
    if (this.place === 'bakery') { this.baked = undefined; this.dough = this.dough.includes(drop) ? this.dough.filter((one) => one !== drop) : [...this.dough.slice(0, 2), drop]; this.#world?.bowl(this.dough); }
    if (this.place === 'brewery' && this.stood === undefined) { this.bottled = undefined; this.dough = this.dough.filter((one) => one !== drop); this.#world?.bowl(this.dough); this.jar = this.jar.includes(drop) ? this.jar.filter((one) => one !== drop) : [...this.jar.slice(0, 1), drop]; this.#do(() => this.#world!.into(this.jar, -1)); }
  }
  /** Any of them will do, from as many titles as there are. */
  #any(many: number) { const next = chance(`${this.night} ${this.shelf.length} ${this.have.length} ${Math.random()}`), left = this.have.filter((one) => !this.jar.includes(one) || this.stood !== undefined).map((one) => ({ one, at: next() })).sort((a, b) => a.at - b.at).map(({ one }) => one), out: Drop[] = []; while (out.length < many && left.length) { const at = Math.max(0, left.findIndex((one) => out.every(({ what }) => what !== one.what) && !out.some(({ from }) => from === one.from && out.length < 2))); out.push(...left.splice(at, 1)); } return out; }
  surprise() { if (this.place === 'bakery') { this.baked = undefined; this.dough = this.#any(3); this.#world?.bowl(this.dough); } else { this.bottled = undefined; const two = this.#any(2); this.#do(async () => { this.jar = two.slice(0, 1); await this.#world!.into(this.jar, -1); this.jar = two; await this.#world!.into(two, -1); }); } }
  bake() { this.#do(async () => { const made = bake(this.dough, this.night, rare); this.#spend(this.dough); this.jar = this.stood === undefined ? this.jar.filter((one) => !this.dough.includes(one)) : this.jar; if (this.stood === undefined) void this.#world!.into(this.jar, -1); this.dough = []; await this.#world!.bake(made); this.baked = made; this.shelf = [...this.shelf, made]; this.#world!.shelve(this.shelf); }); }

  /* The brewery. */
  stand() { this.#do(async () => { this.#spend(this.jar); this.stood = 0; await this.#world!.into(this.jar, 0); }); }
  bottle() { this.#do(async () => { const made = brew(this.jar, this.night, rare); await this.#world!.fill(made); this.jar = []; this.stood = undefined; this.bottled = made; this.shelf = [...this.shelf, made]; this.#world!.shelve(this.shelf); }); }

  /* The party. */
  get can() { return this.shelf.filter(({ left }) => left > 0); }
  #lay() { this.step = 'before'; this.found = ''; this.reactions = 0; this.showing = this.next[0]; this.brings = this.can.at(-1); this.#world?.lay(this.film.wide, guests, this.brings); }
  bring(made: Made) { if (this.step === 'before' && made !== this.brings) { this.brings = made; this.#world?.lay(this.film.wide, guests, made); } }
  begin() { this.#do(async () => { this.step = 'on'; await this.#world!.begin(); if (this.again) this.#world!.does(this.again, 0.3); }); }
  serve() { const made = this.brings; if (made) this.#do(async () => { this.again = undefined; await this.#world!.serve(); this.step = 'served'; this.#world!.does(made, much[made.strength]); if (made.twist === 'sweet' || made.twist === 'cool') void this.#world!.wait(3).then(() => { if (this.step === 'served') this.#world!.hand(this.#winner()); }); this.opened[made.id] ??= `Opened on night ${this.night} with ${names(guests.map(({ name }) => name))}.`; this.shelf = this.shelf.map((one) => (one.id === made.id ? { ...one, left: made.place === 'bakery' ? Math.max(0, one.left - 5) : 0 } : one)).filter(({ place, left }) => place === 'brewery' || left > 0); }); }
  react() { this.reactions++; this.#world?.react(this.reactions * 3 % guests.length); if (this.reactions === 3 && this.brings?.twist === 'sour') this.#world?.hand(this.#winner()); }
  #winner() { return Math.floor(chance(`${this.brings?.id} ${this.night}`)() * guests.length); }
  credits() {
    this.#do(async () => {
      const made = this.brings, title = this.film, eaten = this.step === 'served' ? made : undefined, all = eaten ? [eaten.does, eaten.also] : [], winner = all.includes('dare') ? this.#winner() : -1;
      await this.#world!.credits(winner); const drops = this.#gather(title); this.have = [...this.have, ...drops]; this.fresh = drops; this.night++; this.again = eaten?.twist === 'cool' ? eaten : undefined;
      const said = { big: `${this.reactions || 'No'} ${this.reactions === 1 ? 'reaction' : 'reactions'} bounced off the table.`, ember: 'The room stays warm until you leave.', frost: 'The snow stays on the table until you leave.', tide: 'The rain stops with the last name.', hush: 'And there is the light again.', luck: 'One better card waits in everyone’s next pack.', echo: `All five of you have the same card now, from ${title.name}.`, dare: `It was ${guests[winner]?.name}, who wins a sticker.` };
      this.found = `${eaten ? `${said[eaten.does]} ${eaten.also ? `${said[eaten.also]} ` : ''}` : ''}${this.again ? 'It comes back a little next time. ' : ''}${title.name} left you ${drops.length} new ingredients.`; this.step = 'over';
      // Whatever stood in the jar has had another night.
      if (this.stood !== undefined && this.stood < 3) { const [one] = drops as [Drop, ...Drop[]]; this.jar = [...this.jar, one]; this.stood++; this.have = this.have.filter((other) => other !== one); void this.#world!.into(this.jar, this.stood); }
      this.#world!.shelve(this.shelf);
    });
  }
  #leave() { const drops = this.step === 'over' ? this.fresh.filter((one) => this.have.includes(one)) : []; this.step = 'before'; this.showing = undefined; this.#world?.calm(); if (drops.length) void this.#world?.drops(drops); }

  /* The shelf. */
  look(i: number) { this.looks = i; this.#world?.show(i, this.shelf[i]); }

  /** What stands at the foot of the page: a name, and a few words. */
  get words(): { id: string; name: string; says: string; about?: string } {
    const { place } = this, first = later[place]; if (first) return { id: place, name: first.name, says: first.says, about: first.opens };
    const told = (made: Made) => ({ id: made.id, name: made.name, says: saysOf(made), about: `${made.what}, ${{ gentle: 'mild', good: 'strong', strong: 'very strong' }[made.strength]}` });
    if (place === 'bakery') {
      if (this.baked) return told(this.baked); const [sponge, filling, top] = this.dough;
      if (this.busy) return { id: 'bakes', name: 'In the oven', says: 'It works out its own name.' };
      if (!sponge) return { id: 'bake', name: 'Bakery', says: 'Pick three things for a cake. The first says what it does, the second when, and the third how it looks.' };
      return { id: `dough ${this.dough.map(({ id }) => id).join()}`, name: top ? 'Ready to bake' : filling ? 'Something for the top' : 'Something for the filling', says: `${sponge.what.name} in the sponge: ${effects[sponge.what.does].says}.${filling ? ` ${filling.what.name} in the filling: ${whenOf(sponge.what.does, filling.what.taste)}.` : ''}` };
    }
    if (place === 'brewery') {
      if (this.bottled) return told(this.bottled); if (this.stood === undefined) return this.jar.length ? { id: `jar ${this.jar.length}`, name: this.jar.length > 1 ? 'Ready to stand' : 'One more', says: 'Whatever you watch while it stands goes in too, so nobody knows yet what it will be.' } : { id: 'jar', name: 'Brewery', says: 'Pick two things for the jar. It needs a few nights, and what you watch meanwhile changes it.' };
      const now = brew(this.jar, this.night, rare), last = this.jar.at(-1)!; return this.stood ? { id: `stood ${this.stood}`, name: now.name, says: `${last.title} put ${last.what.name.toLowerCase()} in it. ${saysOf(now)}`, about: `${now.what} so far, after ${['', 'one night', 'two nights', 'three nights'][this.stood]}` } : { id: 'stands', name: 'It stands', says: 'Watch something, and see what the night does to it.' };
    }
    if (place === 'party') {
      const { brings } = this, who = names(guests.map(({ name }) => name));
      if (this.step === 'over') return { id: 'over', name: 'The credits', says: this.found };
      if (this.step === 'served' && brings) return { id: 'served', name: brings.name, says: saysOf(brings), about: brings.does === 'big' || brings.twist === 'sour' ? 'React to see it' : undefined };
      if (this.step === 'on') return { id: 'on', name: this.film.name, says: brings ? `${brings.name} is on the table.${this.again ? ` And there is still something of ${this.again.name} in the air.` : ''}` : 'Nothing on the table tonight.' };
      return { id: `before ${brings?.id}`, name: 'Movie night', says: `${who} are here for ${this.film.name}.${brings ? ` You brought ${brings.name}.` : ' Bake or brew something, and bring it along.'}` };
    }
    if (place === 'shelf') { const made = this.shelf[this.looks]; return made ? { ...told(made), id: `${made.id} ${made.left}`, says: this.opened[made.id] ?? saysOf(made), about: `Night ${made.night}, from ${names([...new Set(made.parts.map(({ title }) => title))])}` } : { id: 'none', name: 'Shelf', says: 'What you bake and brew stands here. A bottle stays when it is empty, with its label and its night.' }; }
    const some = this.over.map(({ name }) => name); return { id: `over ${this.night}`, name: `${names(some)} ${some.length > 1 ? 'are' : 'is'} over`, says: `Every theme leaves something behind. Take ${this.fresh.length > 1 ? `these ${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][this.fresh.length] ?? ''}`.trim() : 'it'} somewhere.` };
  }
}
