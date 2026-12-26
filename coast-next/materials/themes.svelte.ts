import type { Finish, Slot, Theme } from '../../coastal';
import type { Values } from '../settings/list.svelte';
import { finishOf } from './finishes';
import { slots } from './slots';
import { alike, named, presets, read, written, type Named } from './themes';

/** The themes there are, and which one is in use. Those that come with Coast never change: change something in one and it goes on as one of your own. */
export class Themes {
  /** Your own, the newest last. */
  own = $state.raw<Named[]>([]);
  #at = $state(presets[0]!.id);
  #many = 0;
  constructor(private settings: Values) {}
  readonly all = $derived([...presets, ...this.own]);
  readonly theme = $derived.by((): Theme => { const { now } = this.settings; return { primary: finishOf(now, 'primary'), secondary: finishOf(now, 'secondary'), controls: finishOf(now, 'controls') }; });
  /** The one in use. The materials can be set elsewhere too, and then it may be none of them. */
  readonly now = $derived.by((): Named | undefined => { const it = this.all.find(({ id }) => id === this.#at); return it && alike(it.theme, this.theme) ? it : this.all.find(({ theme }) => alike(theme, this.theme)); });
  readonly mine = $derived(!!this.now && this.own.includes(this.now));

  pick = ({ id, theme }: Named) => { this.#at = id; this.#put(theme); };
  #put(theme: Theme) {
    for (const { id } of slots) {
      const { kind, ...rest } = theme[id];
      this.settings.now[id] = kind;
      for (const [part, value] of Object.entries(rest)) this.settings.now[`${id}-${part}`] = value;
    }
  }
  /** One of the materials, changed. */
  set = (slot: Slot, change: Partial<Finish>) => {
    const theme = { ...this.theme, [slot]: { ...this.theme[slot], ...change } }, { now } = this;
    if (now && this.mine) this.own = this.own.map((one) => (one.id === now.id ? { ...one, theme } : one));
    else return this.#add(now ? `My ${now.name}` : 'My theme', theme);
    this.#at = now.id;
    this.#put(theme);
  };
  /** One more of your own, the same as the one in use, to go on from. */
  add = () => this.#add(this.now && !this.mine ? `My ${this.now.name}` : this.now?.name ?? 'My theme', this.theme);
  #add(called: string, theme: Theme) {
    const name = this.#free(called), one = { id: `own-${++this.#many}`, name, theme };
    this.own = [...this.own, one];
    this.pick(one);
  }
  /** The same name with a number, when there is one already. */
  #free(name: string) {
    const taken = new Set(this.all.map((one) => one.name)), bare = name.replace(/ \d+$/, '');
    if (!taken.has(name)) return name;
    for (let i = 2; ; i += 1) { const next = `${named(bare).slice(0, 20)} ${i}`; if (!taken.has(next)) return next; }
  }
  rename = (name: string) => { const { now } = this, next = named(name); if (now && this.mine && next) this.own = this.own.map((one) => (one.id === now.id ? { ...one, name: next } : one)); };
  remove = (gone: Named) => { if (gone.id === this.now?.id) this.pick(presets[0]!); this.own = this.own.filter(({ id }) => id !== gone.id); };
  /** What someone pasted. Says whether it was a theme. */
  paste = (line: string) => { const found = read(line); if (found) this.#add(found.name, found.theme); return !!found; };
  copy = (one: Named) => copied(written(one));
}

/** Puts it where paste finds it. Some places do not let a page do that by itself, and then the old way still may. */
async function copied(words: string) {
  try { await navigator.clipboard.writeText(words); return true; } catch { /* the old way */ }
  const hand = (event: ClipboardEvent) => { event.clipboardData?.setData('text/plain', words); event.preventDefault(); };
  document.addEventListener('copy', hand, { once: true });
  const did = document.execCommand('copy');
  document.removeEventListener('copy', hand);
  return did;
}
