import { tick, type Snippet } from 'svelte';
import type { IconName } from '../elements/Icon.svelte';
import type { Going, Playing, Skippable } from '../elements/playing';

/**
 * Between a `FullPlayer` and the pill that holds its controls, which stand in two layers. Make one and hand it to both.
 * The player says when the controls may be there, the pill what someone does with them.
 */
export class Hands {
  /** From the player: the controls are there, whether it has the whole display, which is left out where it can't, and what takes the keyboard back. */
  there = $state(false);
  full = $state<boolean>();
  flip = $state.raw<() => void>();
  home = $state.raw<HTMLElement>();
  /** Brings the controls, as a hand on the picture does. */
  wake = $state.raw<() => void>();
  /** From the pill: the keyboard is in it, and how high it stands from the foot of the screen, in px. */
  keys = $state(false);
  high = $state(0);
  /** How far apart what is seen in the grown row stands, in px, for the buttons that stand at its ends. */
  between = $state<number>();
  /** What is said or written stands where the subtitles do, so those come up at the top. */
  talks = $state(false);
  /** What is open in it, by its id. */
  page = $state<string>();
  /** How far from the start of the pill the middle of what chooses in it is, in px, for the panel over that. */
  spot = $state<number>();
  /** Where the line is dragged to, and what is pointed at on it, in seconds. */
  moving = $state<number>();
  pointing = $state<number>();
  /** What comes out over that place is there, right where a `Caption` stands. Hand it to that as `waits`. */
  shows = $state(false);
  /** The pill is out by itself, for the way past an intro and the like. What stands at the foot makes room for it, as for all of the controls. */
  offers = $state(false);
  /** A hand is down on something in it that is dragged, like the volume. The controls stay for as long as it is. */
  holds = $state(false);
  /** The line itself, for what comes out over the place someone goes to on it. */
  line = $state.raw<HTMLElement>();
}

/** What a pill needs to hold the bar of what is playing, or of a page. */
export type Held = {
  hands: Hands;
  /** What plays, or what a page goes along while nothing does. That one is always all there. */
  playing: Playing | Going;
  /** Who has the controls, when that is someone else. */
  host?: string;
  /** What opens in the pill, each with a button of its own, like the subtitles or the episodes. */
  pages?: { id: string; icon: IconName; label: string; /** What it opens over the pill. */ content?: Snippet; /** Or the lines of a menu it opens instead. */ menu?: Snippet; /** Or what a press does right away. */ onclick?: () => void; pressed?: boolean; disabled?: boolean; /** An experiment, see `coast-next/queue`: as wide as a panel, or in the pill itself. */ as?: 'panel' | 'row'; /** With `as: 'panel'`, also an experiment: what the panel can show. These come out of its button in the bar, as the line for the volume does out of its own, and the panel stands over them. */ choices?: { value: string; label: string; icon: IconName }[]; choice?: string; onchoose?: (value: string) => void }[];
  /** From 0 to 100. Without it there is no volume. */
  volume?: number;
  muted?: boolean;
  onplay: () => void;
  /** What the button that plays says on a page, like Resume. Without it a page has none. */
  play?: string;
  /** What it would play is not there. */
  off?: boolean;
  onstop: () => void;
  onseek: (seconds: number) => void;
  /** Hears where the line of a page is dragged to, and nothing once it is let go. */
  onlook?: (to?: number) => void;
  onback?: () => void;
  /** On to the next one. For a film it is also what the way past its last credits does, so without it there is none. */
  onskip?: () => void;
  onvolume?: (to: number) => void;
  onmute?: () => void;
};

/**
 * One thing that splits off from a pill and flows back into it: made while it is still one with it, out a step later, and gone once it is back.
 * Hand `connected={!out}` and `onjoin={joined}` to its glass, and draw it while there is a `what`.
 */
export class Drop<T> {
  what = $state.raw<T>();
  out = $state(false);
  /** It is still being drawn as one with the pill. Sent out before that, it would stand there at once. */
  #waits = false;
  /** The next one changes what it holds. Nothing sends it back, with the last one still in it. */
  set(next: T | undefined) {
    if (next === undefined) { this.#waits = this.out = false; return; }
    const fresh = this.what === undefined;
    this.what = next;
    if (this.#waits) return;
    if (!fresh) { this.out = true; return; }
    this.#waits = true;
    void tick().then(() => { if (this.#waits) this.out = true; this.#waits = false; });
  }
  joined = () => { if (!this.out && !this.#waits) this.what = undefined; };
}
/** Past an intro and the like: to its end, or on to the next one where that is the end of all of it. */
export const pass = (player: Held, { end, last }: Pick<Skippable, 'end' | 'last'>) => (last ? player.onskip?.() : player.onseek(end));
