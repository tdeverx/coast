// What is playing on the whole screen, all made up: a clock that runs, a film, a season and a record, and what a player can be set to.
import type { NoteContent, Playing } from '../../coastal';
import { from } from '../for-you/media';

const titles = from(0), title = (id: string) => titles.find((one) => one.id === id)!;
const parts = (length: number, ...names: [number, string][]) => names.map(([share, title]) => ({ at: Math.round(share * length), title }));

export const film: Playing = { id: 'night-ferry', kind: 'film', title: 'Night Ferry', art: title('night-ferry').wide, at: 1710, length: 6840,
  chapters: parts(6840, [0, 'The last boat'], [0.12, 'Fog'], [0.27, 'Lights on the water'], [0.46, 'The second bell'], [0.68, 'Open sea'], [0.86, 'Morning']) };
export const episodes: Playing[] = [['Low Water', 'kestrel-station', 2820], ['The Long Tide', 'hollow-tide', 2904], ['Signal Lamp', 'saltglass', 2766], ['What the Gulls Know', 'understory', 2880], ['Harbour Day', 'amber-route', 3120]]
  .map(([name, still, length], i) => ({ id: `kestrel-${i + 1}`, kind: 'film', title: 'Kestrel Station', line: `S2 E${i + 1}  ${name}`, art: title(String(still)).wide, at: 0, length: Number(length),
    chapters: parts(Number(length), [0, 'Before'], [0.05, 'Opening'], [0.07, String(name)], [0.55, 'After the storm'], [0.96, 'Credits']) }));
export const songs: Playing[] = [['Slow Harbour', 'emberline', 214], ['Glass Weather', 'low-sun', 187], ['Paper Lanterns', 'paper-astronomers', 242], ['Room 9', 'parallax-motel', 201], ['First Frost', 'winterkeep', 226]]
  .map(([name, cover, length]) => ({ id: String(name), kind: 'song', title: String(name), line: 'June Alder', art: title(String(cover)).wide, at: 0, length: Number(length) }));
const lines = ['You said it only lit when someone was coming home.', 'Then someone is.', 'There’s no boat out there. I’d have heard it.', 'Listen again.'];

/** Seconds before the end when the next episode is offered. */
const NEXT = 45;

export class Showing {
  playing = $state.raw<Playing | undefined>(film);
  /** The whole screen is wanted, and it is still drawn there. */
  open = $state(false);
  there = $state(false);
  host = $state<string>();
  volume = $state(70);
  muted = $state(false);
  subtitles = $state('English');
  sound = $state('English');
  quality = $state('Original');
  /** Asked to stay with the credits of this one. */
  #stays = $state<string>();
  #tick = setInterval(() => {
    const now = this.playing;
    if (!now || now.paused) return;
    if (now.at + 1 < now.length) this.seek(now.at + 1);
    else if (this.next) this.start(this.next);
    else this.playing = { ...now, at: now.length, paused: true };
  }, 1000);

  /** What it is one of, like the season, in order. */
  readonly list = $derived([episodes, songs].find((list) => list.some(({ id }) => id === this.playing?.id)) ?? []);
  readonly #place = $derived(this.list.findIndex(({ id }) => id === this.playing?.id));
  readonly next = $derived.by((): Playing | undefined => (this.playing?.kind === 'song' ? this.list[(this.#place + 1) % this.list.length] : this.list[this.#place + 1]));
  readonly words = $derived(this.subtitles === 'Off' || !this.playing ? undefined : [...lines, undefined][Math.floor(this.playing.at / 4) % (lines.length + 1)]);
  /** Near the end of an episode, the next one. */
  readonly offer = $derived.by((): NoteContent[] => {
    const now = this.playing, next = this.next;
    if (!this.there || !now || now.kind === 'song' || !next || this.host || this.#stays === now.id || now.length - now.at > NEXT) return [];
    return [{ id: `next-${next.id}`, title: 'Next episode', line: next.line, art: next.art, left: Math.max(0, now.length - now.at), actions: [{ text: 'Play now', icon: 'play', main: true, run: () => this.start(next) }, { text: 'Stay', icon: 'close', run: this.stay }] }];
  });

  start = (what: Playing) => { this.playing = { ...what }; this.#stays = undefined; };
  play = () => { const now = this.playing; if (now) this.playing = { ...now, paused: !now.paused, at: now.at >= now.length ? 0 : now.at }; };
  seek = (at: number) => { if (this.playing) this.playing = { ...this.playing, at }; };
  skip = () => { if (this.next) this.start(this.next); };
  /** Back to its start, or right at the start to the one before. */
  back = () => { const now = this.playing; if (now) { if (now.at > 5) this.seek(0); else this.start(this.list.at(this.#place - 1)!); } };
  stay = () => { this.#stays = this.playing?.id; };
  stop = () => { if (this.open) { this.open = false; } this.playing = undefined; this.host = undefined; };
  full = () => { this.open = this.there = true; };
  end() { clearInterval(this.#tick); }
}
