// Everything the old lab keeps for its eight awards, with the same names, the same starting values and the same rules. Only what draws the controls is new.
import { untrack } from 'svelte';
import { dayKey, editions, startLook, ticketShapes, ticketStyles, type Art, type Design, type Face, type Look, type Maps, type Ticket } from '../../renderers/awards/index.js';
import { startPattern, type Pattern } from '../../coastal/studio';
import type { IconName } from '../../coastal';
import { awardDiary } from '../../src/routes/(classic)/ui-preview/awards/diary.svelte';
import { load, type Kind, type Slot } from './pictures';
import { Picker, type Sample } from './picker.svelte';

export const awards = [
  { id: 'coin', name: 'Coin', icon: 'trophy' },
  { id: 'ticket', name: 'Foil cinema ticket', icon: 'ticket' },
  { id: 'card', name: 'Collector card', icon: 'collection' },
  { id: 'stamp', name: 'Postage stamp', icon: 'mail' },
  { id: 'weekly', name: 'Weekly activity punch card', icon: 'calendar' },
  { id: 'passport', name: 'Cinema passport', icon: 'book' },
  { id: 'postcard', name: 'Travel postcard', icon: 'send' },
  { id: 'arcade', name: 'Arcade redemption tickets', icon: 'gamepad' },
] as const satisfies { id: string; name: string; icon: IconName }[];
export type Form = (typeof awards)[number]['id'];

type Reads = Parameters<ReturnType<typeof awardDiary>['travel']>[0];
/** The diary asks only for these. */
const asRead = (sample: Sample | undefined) => sample as unknown as Reads;
const today = () => dayKey(new Date());
const first = () => ({ name: 'Coast collector', date: today(), achievement: 'Opening Night' });
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

export class Lab {
  form = $state<Form>('coin');
  award = $derived(awards.find(({ id }) => id === this.form)!);
  edition = $state<Record<string, string>>({ ...Object.fromEntries(Object.entries(editions).map(([key, all]) => [key, Object.keys(all)[0]!])), coin: 'silver' });
  rim = $state('brass');
  coat = $state('off');
  coverage = $state('all');
  shape = $state(Object.keys(ticketShapes)[0]!);
  sides = $state<Partial<Record<Form, Face>>>({ coin: 'front', ticket: 'front', card: 'front' });
  side = $derived(this.sides[this.form]);
  styles = $state(ticketStyles());
  layer = $state<Record<Face, string>>({ front: 'feature', back: 'stock' });
  ticketSide = $derived<Face>(this.sides.ticket ?? 'front');
  layerStyle = $derived(this.styles[this.ticketSide].settings[this.layer[this.ticketSide]]!);
  milestone = $state('opening');
  cardImage = $state('single');
  cardFinish = $state('original');

  /** What someone is writing for the coin. It is only struck when they say so. */
  label = $state('Opening Night');
  custom = $state('');
  username = $state('Coast collector');
  date = $state(today());
  inscription = $state.raw(first());
  strike = () => { this.inscription = { name: this.username, date: this.date, achievement: this.label === 'custom' ? this.custom : this.label }; };

  moving = $state(!quiet.matches);
  /** How it is lit, and what glitters on it. The same for all of them, so they can be compared. */
  look = $state.raw<Look>(startLook);
  set = (part: Partial<Look>) => { this.look = { ...this.look, ...part }; };
  maps = $state.raw<Pick<Maps, 'normal' | 'height'>[]>();
  processing = $state('');
  retry = $state(0);
  alternate = $state.raw<Art>();
  altStatus = $state('');

  artwork = new Picker();
  diary = awardDiary();
  /** Which of the two pictures of a ticket or a stamp someone is choosing. The others have one of their own. */
  slot = $state<Slot>('logo');
  artworkSlot = $derived<Slot>(this.form === 'coin' ? (this.side === 'front' ? 'logo' : 'scene') : this.form === 'card' ? (this.side === 'back' ? 'logo' : 'scene') : ['arcade', 'passport', 'postcard', 'weekly'].includes(this.form) ? 'logo' : this.slot);
  kind = $state<Kind>('logos');

  /** What it stands on. */
  pattern = $state.raw<Pattern>(startPattern);
  rate = $state(false);

  isTravel = $derived(this.form === 'passport' || this.form === 'postcard');
  #tickets = new Map<string, Ticket>();
  #next = 1;
  #version = $state(0);
  issued = $state(0);
  strip = $state.raw<Design['arcadeStrip']>([]);
  ticket = $derived.by(() => {
    const { sample } = this.artwork;
    if (this.form !== 'ticket' || !sample) return;
    const key = JSON.stringify([sample.title.id, this.shape, this.edition.ticket]);
    if (!this.#tickets.has(key)) this.#tickets.set(key, { serial: String(this.#next++).padStart(4, '0'), party: 'Friday Film Club', holder: 'Coast collector', guests: ['Coast collector', 'Mira', 'Jules'], admission: null });
    void this.#version;
    return { ...this.#tickets.get(key)!, key };
  });
  admit = (used: boolean) => {
    if (!this.ticket) return;
    this.#tickets.get(this.ticket.key)!.admission = used ? { stamp: { x: Math.random(), y: Math.random(), angle: ((Math.random() - 0.5) * Math.PI) / 7 } } : null;
    this.#version++;
  };
  dispense = () => { const { sample } = this.artwork; if (sample) this.strip = [...this.strip, { serial: ++this.issued, title: sample.title.title, art: sample.logo }].slice(-3); };

  travelOptions = $derived(this.isTravel ? this.diary.pages(asRead(this.artwork.sample), this.form === 'passport') : []);
  travel = $derived(this.isTravel ? this.diary.travel(asRead(this.artwork.sample), this.form === 'passport') : null);
  logged = $derived(!!(this.form === 'weekly' ? this.diary.week?.days.some((day) => day.key === this.diary.day && day.title) : this.diary.logged(asRead(this.artwork.sample))));
  log = () => this.diary.log(this.form, asRead(this.artwork.sample));

  design = $derived.by((): Design | undefined => {
    const { sample } = this.artwork, { form } = this;
    if (!sample) return;
    return { front: sample.logo, scene: sample.scene, sceneItem: sample.title, title: sample.title.title, year: sample.title.year,
      medium: sample.title.id.startsWith('tv/') ? 'Series' : 'Film', issueNumber: sample.title.id.split('/')[1]!, stats: sample.stats,
      edition: this.edition[form], rimMetal: this.rim, iridescence: this.coat, filmArea: this.coverage, cardFinish: this.cardFinish, alternate: this.alternate, milestone: this.milestone,
      ticketShape: this.shape, ticketStyles: form === 'ticket' ? $state.snapshot(this.styles) : undefined, ticket: this.ticket, admission: this.ticket?.admission,
      week: form === 'weekly' ? this.diary.week : undefined, travel: this.travel, arcadeStrip: this.strip } as Design;
  });

  constructor() {
    void this.artwork.preview('movie/101');
    $effect(() => { this.kind = this.artworkSlot === 'logo' ? 'logos' : 'backdrops'; });
    $effect(() => { if (this.isTravel) untrack(() => this.diary.open()); });
    $effect(() => { if (this.ticket) this.sides.ticket = this.ticket.admission ? 'back' : 'front'; });
    // The second picture of a card that shows another one as it turns.
    $effect(() => {
      const { sample, gallery } = this.artwork;
      this.alternate = undefined;
      this.altStatus = '';
      if (this.form !== 'card' || this.cardImage !== 'lenticular' || !sample) return;
      const other = gallery?.backdrops.find(({ id }) => id !== sample.chosen.scene);
      if (!other) { this.altStatus = 'One backdrop available.'; return; }
      let here = true;
      this.altStatus = 'Loading second backdrop…';
      load(other).then((art) => { if (here) { this.alternate = art; this.altStatus = ''; } }, () => { if (here) this.altStatus = 'Second backdrop unavailable.'; });
      return () => { here = false; };
    });
    $effect(() => {
      const sync = () => { this.moving = !quiet.matches; }, { refresh } = this.diary;
      quiet.addEventListener('change', sync);
      addEventListener('focus', refresh);
      addEventListener('storage', refresh);
      return () => { this.diary.close(); quiet.removeEventListener('change', sync); removeEventListener('focus', refresh); removeEventListener('storage', refresh); };
    });
  }
}
