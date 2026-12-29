// What was reported and how far that is. All made up, and shared by every idea, so what is sent in one is there in the next.
import { clock, lasts, type ChatLine, type IconName, type NoteContent, type Step } from '../../coastal';
import { from } from '../for-you/media';
import { face } from '../hub-rows/going.svelte';

export { face };
export const film = (id: string) => from(0).find((title) => title.id === id)!;

export type Kind = 'show' | 'movie' | 'book' | 'album' | 'game';
/** One of four, because Seerr knows four: video, audio, subtitles and other. */
export type About = { id: string; name: string; icon: IconName; signs: string[] };
const details: About = { id: 'other', name: 'Something else', icon: 'info', signs: ['It won’t play', 'Wrong picture or story'] };
const screened: About[] = [
  { id: 'picture', name: 'Picture', icon: 'image', signs: ['It stutters or stops', 'It looks bad', 'It’s the wrong one'] },
  { id: 'sound', name: 'Sound', icon: 'volume', signs: ['Wrong language', 'Out of time', 'No sound'] },
  { id: 'subtitles', name: 'Subtitles', icon: 'subtitles', signs: ['Too early or too late', 'Wrong language', 'They’re missing'] },
  details,
];
export const kinds: Record<Kind, { name: string; icon: IconName; title: string; /** Whether Seerr can hold a report about it. */ seerr: boolean; abouts: About[] }> = {
  show: { name: 'Show', icon: 'tv', title: 'winterkeep', seerr: true, abouts: screened },
  movie: { name: 'Movie', icon: 'film', title: 'night-ferry', seerr: true, abouts: screened },
  book: { name: 'Book', icon: 'book', title: 'paper-astronomers', seerr: false, abouts: [
    { id: 'pages', name: 'Pages', icon: 'book', signs: ['Pages are missing', 'They’re in the wrong order', 'Hard to read'] },
    { ...details, signs: ['It won’t open', 'It’s the wrong book', 'Wrong cover or story'] } ] },
  album: { name: 'Album', icon: 'music', title: 'emberline', seerr: false, abouts: [
    { id: 'sound', name: 'Sound', icon: 'volume', signs: ['It skips or crackles', 'It’s the wrong song', 'No sound'] },
    { id: 'words', name: 'Lyrics', icon: 'chat', signs: ['Out of time', 'Wrong words'] },
    { ...details, signs: ['A song is missing', 'Wrong cover or names'] } ] },
  game: { name: 'Game', icon: 'gamepad', title: 'low-sun', seerr: false, abouts: [{ ...details, name: 'What it says', signs: ['Wrong cover or story', 'Achievements don’t match', 'Wrong version'] }] },
};
/** Which part of a show. The first is where someone is. */
export const wheres = ['Season 4, episode 4', 'All of season 4', 'The whole show'];

/** Told, being looked at, fixed, and right again. Seerr only knows open and resolved: the first two are open there. */
export type Stage = 0 | 1 | 2 | 3;
export const stages = ['Morgan knows', 'Being looked at', 'Fixed, says Morgan', 'All good again'] as const;
export type Report = {
  id: string; name: string; art: string; tall: string; kind: Kind; about: string; icon: IconName; what: string; where?: string;
  /** In seconds, when it was caught while watching. */
  at?: number;
  stage: Stage; /** It can’t be fixed, and why. */ no?: string;
  /** Everyone who has it, whoever told first in front. `You` is one of them. */
  who: string[]; when: string; lines: ChatLine[]; fresh?: boolean; ends?: NoteContent['ends'];
};
export const placeOf = ({ where, at }: Pick<Report, 'where' | 'at'>) => (at === undefined ? where : where ? `${where}, at ${clock(at)}` : `At ${clock(at)}`);
const low = (words: string) => words[0]!.toLowerCase() + words.slice(1);
/** What it is about and what is wrong with it, in one go. */
export const saysOf = ({ about, what }: Pick<Report, 'about' | 'what'>) => (about === details.name ? what : `${about}: ${low(what)}`);
export const lineOf = (one: Report) => [saysOf(one), one.where && low(one.where).replace(/^season (\d+), episode /, 'S$1 E')].filter(Boolean).join(', ');
export const many = (who: string[]) => (who.length > 1 ? `${who.length} people have this` : who[0] === 'You' ? 'Only you told so far' : `Only ${who[0]} told so far`);
/** Whoever has it, as an admin reads it. The one who is `You` for themselves is Rowan for everyone else. */
export const named = (who: string) => (who === 'You' ? 'Rowan' : who);
export const together = (who: string[]) => new Intl.ListFormat('en-GB').format(who.map(named));

let count = 0;
export const line = (text: string, who?: string): ChatLine => ({ id: `line-${(count += 1)}`, text, from: who ? face(who) : undefined });
const report = (id: string, title: string, kind: Kind, about: string, what: string, more: Partial<Report> & Pick<Report, 'who' | 'when'>): Report => {
  const { name, wide, tall } = film(title), of = kinds[kind].abouts.find((one) => one.id === about)!;
  return { id, name, art: wide!, tall: tall!, kind, about: of.name, icon: of.icon, what, stage: 0, lines: [], ...more };
};
const all = () => [
  report('late', 'winterkeep', 'show', 'subtitles', 'Too early or too late', { where: 'Season 4, episode 4', at: 1452, who: ['June', 'Sol'], when: 'Today at 20:14', lines: [line('They come about three seconds after the words', 'June')] }),
  report('dub', 'parallax-motel', 'show', 'sound', 'Wrong language', { where: 'All of season 1', stage: 1, who: ['You'], when: 'Yesterday at 21:40', lines: [line('It’s all in German'), line('I see it, getting another copy tonight', 'Morgan')] }),
  report('stop', 'hollow-tide', 'movie', 'picture', 'It stutters or stops', { at: 3127, stage: 2, who: ['You', 'Pip'], when: 'On Sunday', lines: [line('Always at the same moment'), line('New copy is in, have a look', 'Morgan')] }),
  report('pages', 'paper-astronomers', 'book', 'pages', 'Pages are missing', { who: ['Pip'], when: 'On Monday', lines: [line('It goes from 40 to 57', 'Pip')] }),
];

export class Reports {
  kind = $state<Kind>('show');
  where = $state(wheres[0]!);
  /** The moment it was caught at, in seconds. */
  at = $state<number>();
  all = $state.raw<Report[]>(all());
  get of() { return kinds[this.kind]; }
  get title() { return film(this.of.title); }
  /** Yours, and for whoever answers everybody’s. */
  get mine() { return this.all.filter(({ who }) => who.includes('You')); }
  get waits() { return this.all.filter(({ stage, no }) => stage < 2 && !no).sort((one, other) => other.who.length - one.who.length); }
  /** What others told already about the title someone is at. */
  get known() { return this.all.filter((one) => one.name === this.title.name && one.stage < 2 && !one.no && !one.fresh); }
  one = (id: string | undefined) => this.all.find((one) => one.id === id);
  change = (id: string, to: Partial<Report>) => { this.all = this.all.map((one) => (one.id === id ? { ...one, ...to } : one)); };
  #timer?: ReturnType<typeof setTimeout>;
  /** On top of your own, and for a few seconds it can be taken back. */
  send = (about: string, what: string, words?: string) => {
    clearTimeout(this.#timer);
    const over = lasts.undo * 1000 * 2;
    this.all = [report('new', this.of.title, this.kind, about, what, { where: this.kind === 'show' ? this.where : undefined, at: this.at, who: ['You'], when: 'Just now', fresh: true, ends: { at: performance.now() + over, over }, lines: words ? [line(words)] : [] }), ...this.all.filter(({ id }) => id !== 'new')];
    this.#timer = setTimeout(() => this.change('new', { ends: undefined }), over);
  };
  drop = (id: string) => { this.all = this.all.filter((one) => one.id !== id); };
  /** You have it too, or no longer say so. */
  join = (id: string) => { const one = this.one(id); if (one) this.change(id, { who: one.who.includes('You') ? one.who.filter((who) => who !== 'You') : [...one.who, 'You'] }); };
  say = (id: string, text: string, who?: string) => { const one = this.one(id); if (one) this.change(id, { lines: [...one.lines, line(text, who)] }); };
  move = (id: string, stage: Stage) => this.change(id, { stage, no: undefined, fresh: undefined, ends: undefined });
  /** What an admin does next, for whoever tries it out alone. */
  next = (id: string) => { const one = this.one(id); if (!one) return; if (one.stage === 0) { this.move(id, 1); this.say(id, 'On it', 'Morgan'); } else if (one.stage === 1) { this.move(id, 2); this.say(id, 'Fixed, have a look', 'Morgan'); } };
  reset = () => { clearTimeout(this.#timer); this.where = wheres[0]!; this.at = undefined; this.all = all(); };
}

export const stepsOf = (one: Report): Step[] => {
  const you = one.who.includes('You');
  return [
    { name: you ? 'You told Morgan' : `${one.who[0]} told you`, line: one.when, icon: 'flag' },
    { name: 'Being looked at', line: one.stage > 0 ? 'Morgan is on it' : undefined, icon: 'eye' },
    { name: 'Fixed', line: one.stage > 1 ? 'Morgan says so' : undefined, icon: 'check' },
    { name: 'All good again', line: one.stage > 2 ? 'You checked' : you ? 'You say when' : undefined, icon: 'heart' },
  ];
};
export const placeAt = ({ stage }: Report) => (stage === 3 ? 3.99 : stage + 0.5);
