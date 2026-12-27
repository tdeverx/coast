// Where you are, which split and which menu. No looks in here.
import { tick } from 'svelte';
import { always, picked, said, splits, stepped, waysTo, yours, type Place } from './splits';
import { title, titles, about, type Title } from './titles';

/** `find` is what someone came for: it stands first. */
export type At = { place?: string; part?: string; title?: string; find?: string };
export type Form = 'mixed' | 'steps' | 'once' | 'pictures' | 'named' | 'strip';
/** What each is good and bad at is about the types, seven lines of them. */
export const forms: { id: Form; name: string; idea: string; good: string; bad: string; /** The one that was picked. */ picked?: boolean }[] = [
  { id: 'mixed', name: 'Combined', idea: 'Says where you are, icons on top, pictures below.', picked: true,
    good: 'You always see which type you are in, and any other is one press more. The same pill opens and closes it.', bad: 'For You, Discover, Later and Upcoming are only icons.' },
  { id: 'once', name: 'All at once', idea: 'Everything on one sheet.',
    good: 'One press to any type. For You, Discover, Later and Upcoming share one line, so the types have the rest.', bad: 'Those four are only icons. Discover and Later are for all types together.' },
  { id: 'steps', name: 'Step in', idea: 'Each type has its own pages.',
    good: 'Closest to today. Discover only films, or keep only books for later.', bad: 'Always two presses, and Discover and Later are there seven times.' },
  { id: 'pictures', name: 'Pictures', idea: 'A picture of what is in it.',
    good: 'The easiest to tell apart, and the nicest to look at.', bad: 'The tallest of the five, and the names lie on top of the picture.' },
  { id: 'named', name: 'Where you are', idea: 'The button says it.',
    good: 'You always see which type you are in, also far down the page.', bad: 'The button changes width with every page, and the search moves with it.' },
  { id: 'strip', name: 'Along the top', idea: 'Always in sight.',
    good: 'No menu to open for the types.', bad: 'Seven words take most of the top. On a phone they stand on the page and scroll sideways, and an eighth type won’t fit.' },
];
/** What artwork a type has in the menu, by letter, and how its icon, name and number stand, by number. People name the two together, like B2. */
export const arts = [
  { id: 'side', name: 'One picture', line: 'It fades the way the sidebar’s does' },
  { id: 'covers', name: 'Several covers', line: 'What is in it, with the same fade' },
  { id: 'soft', name: 'Out of focus', line: 'The picture blurs under the name' },
] as const;
export const lays = [
  { id: 'line', name: 'One line', line: 'Icon, name and number beside each other' },
  { id: 'round', name: 'Round icon', line: 'Like the rows in the sidebar' },
  { id: 'large', name: 'Large name', line: 'No icon' },
  { id: 'over', name: 'Large name, small icon', line: 'Icon and number above it. The one I would take, with A' },
] as const;
const asked = new URLSearchParams(location.search);

export class Menus {
  form = $state<Form>(forms.find(({ id }) => id === asked.get('menu'))?.id ?? 'mixed');
  id = $state(splits.find(({ id }) => id === asked.get('split'))?.id ?? 'types');
  /** What stands in a menu of your own. */
  picked = $state(picked);
  at = $state.raw<At>({});
  trail = $state.raw<At[]>([]);
  /** Which of the `arts` and of the `lays`. `?cell=B2` opens one. */
  art = $state<string>(arts['ABC'.indexOf((asked.get('cell') ?? '')[0] || '-')]?.id ?? 'side');
  lay = $state<string>(lays[Number((asked.get('cell') ?? '')[1]) - 1]?.id ?? 'over');
  /** Another look is being picked while the menu is open, so that press does not close it. */
  held = $state(false);
  draw = ({ art = this.art, lay = this.lay }: { art?: string; lay?: string }) => { this.art = art; this.lay = lay; if (this.form !== 'mixed') void this.change('mixed'); else this.open = true; };
  /** The menu is open. */
  open = $state(false);
  options = $state(false);
  search = $state(false);
  query = $state('');
  cursor = $state(0);

  readonly split = $derived(splits.find(({ id }) => id === this.id)!);
  /** The types in the menu with steps: each has pages of its own. */
  readonly paged = $derived(this.id === 'types' && this.form === 'steps');
  readonly places = $derived(this.id === 'yours' ? yours(this.picked) : this.paged ? stepped : this.split.places);
  readonly own = $derived(!!this.split.own || this.paged);
  readonly kind = $derived(forms.find(({ id }) => id === this.form)!);
  /** The places side by side, with the front first. */
  readonly along = $derived([{ value: '', label: 'For You' }, ...this.places.map(({ id, name }) => ({ value: id, label: name }))]);
  /** What is there beside the split. */
  readonly always = $derived(this.own ? [] : always);
  readonly place = $derived(this.one(this.at));
  readonly name = $derived(this.nameOf(this.at));
  /** What a title is stands on the button too, so that never gets longer than the longest type. */
  readonly stands = $derived(this.at.title ? this.ways(title(this.at.title))[0]?.place : this.place);
  readonly icon = $derived(this.place?.icon ?? 'home');
  readonly before = $derived(this.trail.length ? this.nameOf(this.trail.at(-1)!) : undefined);

  one({ place }: At): Place | undefined { return [...this.places, ...always].find(({ id }) => id === place); }
  nameOf(at: At) { return at.title ? title(at.title).name : this.one(at)?.name ?? 'For You'; }
  go = (to: At) => {
    const at = this.whole(to);
    if (JSON.stringify(at) === JSON.stringify(this.at)) return void window.scrollTo({ top: 0 });
    // The menu leads to every place and says which one this is, so only a title has a way back.
    this.trail = at.title ? [...this.trail, this.at] : [];
    this.at = at; window.scrollTo({ top: 0 });
  };
  back = () => { const last = this.trail.at(-1); if (!last) return; this.trail = this.trail.slice(0, -1); this.at = last; };
  /** Another part of the same page is no step further. */
  turn = (part?: string) => { this.at = { place: this.at.place, part }; };
  /** A type with pages of its own opens on its library. */
  whole(at: At): At { return this.paged && !at.part && this.places.some(({ id }) => id === at.place) ? { ...at, part: `${at.place}-library` } : at; }
  /** Another menu on the same page, and open, since that is what there is to see. */
  change = async (form: Form, open = true) => {
    this.open = false; this.form = form;
    this.at = this.at.title ? this.at : this.whole({ place: this.at.place }); this.trail = [];
    await tick(); this.open = open && form !== 'strip' && form !== 'named';
  };
  /** Another split starts at the front, with its menu open, since that is what there is to see. */
  take = async (id: string, open = true) => {
    this.id = id; this.at = {}; this.trail = []; window.scrollTo({ top: 0 });
    if (!open) return;
    await tick(); this.open = this.form !== 'strip' && this.form !== 'named';
  };
  ways(one: Title) { return waysTo(one, one.away || one.soon ? always : this.places); }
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
