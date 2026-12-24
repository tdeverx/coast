// What is playing, all made up: a clock that runs, and songs to go on to. For the player, and for the first row in the hub.
import type { NoteContent, Playing } from '../../coastal';
import { from } from '../for-you/media';

const art = (id: string) => from(0).find((one) => one.id === id)!.wide;
export const film: Playing = { id: 'night-ferry', kind: 'film', title: 'Night Ferry', art: art('night-ferry'), at: 1710, length: 6840 };
const songs: Playing[] = [['Slow Harbour', 'emberline', 214], ['Glass Weather', 'low-sun', 187], ['Paper Lanterns', 'paper-astronomers', 242]]
  .map(([name, cover, length]) => ({ id: String(name), kind: 'song', title: String(name), line: 'June Alder', art: art(String(cover)), at: 0, length: Number(length) }));

export class Playback {
  #now = $state.raw<Playing>(film);
  #door: { on: boolean };
  #tick = setInterval(() => {
    const now = this.playing;
    if (!now || now.paused) return;
    if (now.kind === 'song' && now.at + 1 >= now.length) this.skip();
    else this.seek(Math.min(now.length, now.at + 1));
  }, 1000);

  /** Whether anything plays can be kept by someone else, like the panel to try things. */
  constructor(door?: { on: boolean }) {
    let on = $state(false);
    this.#door = door ?? { get on() { return on; }, set on(to) { on = to; } };
  }
  get playing() { return this.#door.on ? this.#now : undefined; }
  start(what: Playing) { this.#now = what; this.#door.on = true; }
  flip = () => { this.#now = { ...this.#now, paused: !this.#now.paused }; };
  skip = () => { this.start({ ...songs[(songs.findIndex(({ id }) => id === this.#now.id) + 1) % songs.length] }); };
  stop = () => { this.#door.on = false; };
  seek = (at: number) => { this.#now = { ...this.#now, at }; };
  /** In the hub it is the first thing going on. */
  get row(): NoteContent[] {
    const now = this.playing;
    return now ? [{ id: `playing-${now.id}`, title: now.title, line: now.line ?? 'Playing', art: now.art, done: now.at / now.length, actions: [
      { text: now.paused ? 'Play' : 'Pause', icon: now.paused ? 'play' : 'pause', run: this.flip }, { text: 'Stop', icon: 'stop', run: this.stop }] }] : [];
  }
  /** Stops the clock, when the page goes. */
  end() { clearInterval(this.#tick); }
}
