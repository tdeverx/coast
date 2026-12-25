// Where you are, which split and which menu. No looks in here.
import { tick } from 'svelte';
import { always, picked, said, splits, waysTo, yours, type Place } from './splits';
import { title, titles, about, type Title } from './titles';

/** `find` is what someone came for: it stands first. */
export type At = { place?: string; part?: string; title?: string; find?: string };
export type Form = 'steps' | 'once' | 'pictures' | 'named' | 'strip';
export const forms: { id: Form; name: string; line: string }[] = [
  { id: 'steps', name: 'Step in', line: 'As today' },
  { id: 'once', name: 'All at once', line: 'Everything on one sheet' },
  { id: 'pictures', name: 'Pictures', line: 'What is in it, and how much' },
  { id: 'named', name: 'Where you are', line: 'The button says it' },
  { id: 'strip', name: 'Along the top', line: 'Always in sight' },
];
const asked = new URLSearchParams(location.search);

export class Menus {
  form = $state<Form>(forms.find(({ id }) => id === asked.get('menu'))?.id ?? 'once');
  id = $state(splits.find(({ id }) => id === asked.get('split'))?.id ?? 'merged');
  /** What stands in a menu of your own. */
  picked = $state(picked);
  at = $state.raw<At>({});
  trail = $state.raw<At[]>([]);
  /** The menu is open. */
  open = $state(false);
  options = $state(false);
  search = $state(false);
  query = $state('');
  cursor = $state(0);

  readonly split = $derived(splits.find(({ id }) => id === this.id)!);
  readonly places = $derived(this.id === 'yours' ? yours(this.picked) : this.split.places);
  /** The places side by side, with the front first. */
  readonly along = $derived([{ value: '', label: 'For You' }, ...this.places.map(({ id, name }) => ({ value: id, label: name }))]);
  /** What is there beside the split. */
  readonly always = $derived(this.split.own ? [] : always);
  readonly place = $derived(this.one(this.at));
  readonly name = $derived(this.nameOf(this.at));
  readonly icon = $derived(this.place?.icon ?? 'home');
  readonly before = $derived(this.trail.length ? this.nameOf(this.trail.at(-1)!) : undefined);

  one({ place }: At): Place | undefined { return [...this.places, ...always].find(({ id }) => id === place); }
  nameOf(at: At) { return at.title ? title(at.title).name : this.one(at)?.name ?? 'For You'; }
  go = (at: At) => {
    if (JSON.stringify(at) === JSON.stringify(this.at)) return void window.scrollTo({ top: 0 });
    this.trail = !at.place && !at.title ? [] : [...this.trail, this.at];
    this.at = at; window.scrollTo({ top: 0 });
  };
  back = () => { const last = this.trail.at(-1); if (!last) return; this.trail = this.trail.slice(0, -1); this.at = last; };
  /** Another part of the same page is no step further. */
  turn = (part?: string) => { this.at = { place: this.at.place, part }; };
  /** Another split starts at the front, with its menu open, since that is what there is to see. */
  take = async (id: string, open = true) => {
    this.id = id; this.at = {}; this.trail = []; window.scrollTo({ top: 0 });
    if (!open) return;
    await tick(); this.open = this.form !== 'strip' && this.form !== 'named';
  };
  ways = (one: Title) => waysTo(one, one.away || one.soon ? always : this.places);
  /** To where it stands, with it in front. */
  find = (one: Title) => { const way = this.ways(one)[0]; if (way) this.go({ place: way.place.id, part: way.part?.id, find: one.id }); };

  input = $state<HTMLInputElement>();
  show = async () => {
    this.search = true; this.query = ''; this.cursor = 0; this.options = false;
    await tick();
    // On a touch screen the keyboard would cover what just opened.
    if (matchMedia('(pointer: fine)').matches) this.input?.focus({ preventScroll: true });
  };
  hide = () => { this.search = false; this.query = ''; };
  readonly found = $derived.by(() => {
    const text = this.query.trim().toLowerCase();
    if (!text) return [];
    const fits = (...words: (string | undefined)[]) => words.some((word) => word?.toLowerCase().split(' ').some((part) => part.startsWith(text)) || word?.toLowerCase().startsWith(text));
    return [
      ...[...this.places, ...this.always].filter(({ name }) => fits(name)).map((place) => ({ id: place.id, label: place.name, icon: place.icon, fit: 'line' as const, opens: true, run: () => this.go({ place: place.id }) })),
      ...titles.filter((one) => fits(one.name, one.by, about(one))).slice(0, 6).map((one) => ({ id: one.id, label: one.name, icon: 'film' as const, fit: 'row' as const, art: one.tall, shape: one.kind === 'music' || one.kind === 'audiobook' ? 'square' as const : 'poster' as const,
        line: `${about(one)} · ${this.ways(one).map(said).join(' and ')}`, opens: false, run: () => this.go({ title: one.id }) })),
    ];
  });
  keydown = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key], many = this.found.length;
    if (by && many) { event.preventDefault(); this.cursor = (this.cursor + by + many) % many; }
    else if (event.key === 'Enter') { event.preventDefault(); this.pick(this.found[this.cursor]); }
    else if (event.key === 'Escape') { event.preventDefault(); this.hide(); }
  };
  pick = (one?: { run: () => void }) => { if (one) { one.run(); this.hide(); } };
}
