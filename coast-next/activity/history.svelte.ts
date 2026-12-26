// Everything Coast told you, once, and what it told whoever runs it, which is kept apart. The pill and Activity read the same list, so an answer in one is an answer in both.
import { lasts, type Moment, type NoteContent } from '../../coastal';
import { groups, type Answer, type Kind } from '../notes/kinds';

/** What only whoever runs Coast hears of. */
const running = new Set(groups.find(({ title }) => title === 'Backstage')!.kinds.map(({ note }) => note.id));
const kinds = new Map(groups.flatMap((group) => group.kinds).map((kind) => [kind.note.id, kind]));
const minute = 60_000;
/** Minutes ago, and what it was. Made up, like the notes. What you did yourself is never in here. */
const past: [ago: number, kind: string][] = [
  [12, 'bea'], [26, 'loved'], [49, 'airs'], [84, 'ready'], [133, 'theo'], [310, 'moving'],
  [1390, 'ana'], [1580, 'plan'], [1720, 'race'], [2890, 'recap'], [2950, 'no'], [4410, 'check'], [5880, 'award'], [8800, 'admin'],
  [18, 'job'], [420, 'matches'], [1466, 'rowan'], [2600, 'nosubtitles'], [7300, 'locked'],
];

export class History {
  now = $state(Date.now());
  moments = $state.raw<Moment[]>([]);
  /** What is about you and your friends, and what is about the server. */
  readonly own = $derived(this.moments.filter(({ note }) => !running.has(note.id)));
  readonly backstage = $derived(this.moments.filter(({ note }) => running.has(note.id)));
  /** Being said right now, the newest first. */
  #saying = $state.raw<string[]>([]);
  /** Answered in the pill while it was only its activity, so what comes of it is said there too. */
  answered = $state<string>();
  readonly notes = $derived(this.#saying.map((id) => this.moments.find(({ note }) => note.id === id)?.note).filter((note) => note !== undefined).filter(({ id }) => this.runs() || !running.has(id)));
  #clock = setInterval(() => {
    this.now = Date.now();
    for (const { note } of this.moments) if (note.left) this.#change(note.id, { ...note, left: note.left - 1 }, true);
  }, 1000);

  /** `runs`: whoever is in use runs the server, so they hear of it too. `onjoin`: the invite to a party was answered here. */
  constructor(private runs: () => boolean = () => true, private onjoin: () => void = () => {}) { this.moments = past.map(([ago, id]) => this.#moment(kinds.get(id)!, this.now - ago * minute)); }

  /** Something happens: it is said, and it is in the list from then on. */
  say(id: string) {
    this.now = Date.now();
    if (this.answered === id) this.answered = undefined;
    this.moments = [this.#moment(kinds.get(id)!, this.now), ...this.moments.filter(({ note }) => note.id !== id)];
    this.#saying = [id, ...this.#saying.filter((one) => one !== id)];
  }
  /** For the pill: an answer there is said there, on top, as one of the newest three. */
  here = (note: NoteContent): NoteContent => ({ ...note, actions: note.actions?.map((action) => ({ ...action, run: () => { this.answered = note.id; this.#saying = this.#saying.toSpliced(2, 0, note.id); action.run(); } })) });
  /** Joined from somewhere else, so the invite is answered. */
  joined() { const kind = kinds.get('party')!, was = this.moments.find(({ note }) => note.id === 'party'); if (was?.note.left !== undefined) this.#answer(kind, kind.answers![0]!); }
  leave = ({ id }: NoteContent) => { this.#saying = this.#saying.filter((one) => one !== id); };
  stop() { clearInterval(this.#clock); }

  #moment(kind: Kind, at: number): Moment {
    const waits = kind.how === 'waits';
    return { at, waits, note: { ...kind.note, stays: waits ? undefined : 6, open: () => this.leave(kind.note), actions: kind.answers?.map((answer) => ({ text: answer.text, tone: answer.tone, icon: answer.icon, run: () => this.#answer(kind, answer) })) } };
  }
  #change(id: string, note: NoteContent, waits?: boolean) { this.moments = this.moments.map((moment) => (moment.note.id === id ? { ...moment, note, waits } : moment)); }
  #answer(kind: Kind, { then, undo }: Answer) {
    const { note } = this.#moment(kind, 0), was = this.moments.find((moment) => moment.note.id === note.id)!;
    this.#change(note.id, { ...note, left: undefined, stays: lasts.undo, ...then, actions: undo ? [{ text: 'Undo', icon: 'undo', runs: true, run: () => this.#change(note.id, was.note, was.waits) }] : undefined });
    if (note.id === 'party') this.onjoin();
  }
}
