// The one sleep timer, for whatever plays: a film, a song or an audiobook. It goes on from one to the next, and rests all of it at a time, or at the end of what plays.
// Not in a party or behind a shared link, where a pause is one for everybody. Make it while a component is being made, once.
import { untrack } from 'svelte';
import { lasts, type Playing } from 'coastal';
import type { Listening } from '../listening/listening.svelte';
import { told } from '../notes/told';
import { minute } from '../card/facts.svelte';
import { steady } from '../when';
import { came, endOf, leftIn, type Rest } from './naps';
import type { Playback } from './playback.svelte';

/** by hand: milliseconds until it looks again, when what plays is still on its way right then */
const AGAIN = 1000;

export class Sleep {
  #rest = $state.raw<Rest>();
  readonly #playback: Playback;
  readonly #listening: Listening;

  constructor(playback: Playback, listening: Listening) {
    this.#playback = playback; this.#listening = listening;
    playback.rests = () => this.#rest === 'end';
    $effect(() => {
      const rest = this.#rest;
      if (!rest || rest === 'end') return;
      const due = () => { const now = this.#playing; if (now && !now.loading) this.#over(); else timer = setTimeout(due, AGAIN); };
      let timer = setTimeout(due, Math.max(0, rest.at - Date.now()));
      return () => clearTimeout(timer);
    });
    // At the end of what plays: the next song or episode doesn't come, so there is nothing to pause. A book goes on into its next chapter, and is held there.
    $effect(() => { if (this.#rest === 'end' && playback.ended) { playback.slept(); this.#rest = undefined; } });
    let before = 0;
    $effect(() => {
      const { book, at, paused } = listening, from = before;
      before = at;
      if (this.#rest !== 'end' || !book || paused) return;
      const to = came(from, at, book.chapters);
      // There first, as going somewhere plays on for as long as it isn't paused yet.
      if (to !== undefined) untrack(() => { listening.seek(to); this.#over(); });
    });
    // Nothing plays any more, or it is everybody's now, so there is nothing to rest. From one thing to the next there is nothing for a moment.
    const idle = $derived(!this.can);
    $effect(() => { if (!idle || !this.#rest) return; const none = setTimeout(() => { this.#rest = undefined; }, lasts.glance * 1000); return () => clearTimeout(none); });
  }

  get #playing(): Playing | undefined { return this.#listening.playing ?? this.#playback.playing; }
  /** There is something to rest, and it is only yours. */
  get can() { const { engine } = this.#playback; return !!this.#playing && !engine.partyRoom && !engine.sharedMode; }
  get rest() { return this.#rest; }
  #until: number | undefined;
  /** What it can wait for the end of, in words, and the moment that is. */
  readonly #end = $derived.by((): { label: string; at: number } | undefined => {
    const now = this.#playing, label = now && endOf(now, this.#playback.engine.currentCard.kind === 'episode');
    if (!label) return;
    // What waits is over later with every minute.
    if (now.paused) void minute();
    this.#until = steady(this.#until, Date.now() + leftIn(now) * 1000);
    return { label, at: (now.kind === 'film' ? this.#playback.over : undefined) ?? this.#until };
  });
  get end() { return this.#end; }
  set = (to?: number | 'end') => { this.#rest = typeof to === 'number' ? { at: Date.now() + to * 60_000, minutes: to } : to; };

  #over = () => {
    const now = this.#playing;
    this.#rest = undefined;
    if (!now) return;
    if (!now.paused) (this.#listening.book ? this.#listening : this.#playback).flip();
    told.say({ icon: 'moon', title: 'Sleep timer', line: `${now.title} is paused` });
  };
}
