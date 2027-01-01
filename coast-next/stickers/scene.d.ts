import type { Sheet, Stuck } from './sheets';
export class Stickers {
  constructor(options: { first: [Sheet, Sheet]; more: () => Sheet; art: (id: string) => Promise<HTMLCanvasElement>; tint: (id: string) => number[][] | undefined; stuck: Stuck[]; told: (now: { stuck: Stuck[]; hand: boolean; front?: number }) => void });
  on(host: HTMLElement): () => void;
  /** Lays another sheet on top. */
  bring(sheet: Sheet): Promise<void>;
  /** What everything still on a sheet is printed on, made from what each has of its own. */
  print(finish: (own: string) => string): void;
  /** Another picture for everything still on a sheet: turns an id into the one it should be. */
  layer(change: (id: string) => string): Promise<void>;
  dark(is: boolean): void;
  /** Takes everything off the wall. Only a demo can. */
  clear(): void;
  /** Another hero, with what is stuck on that one. */
  show(stuck: Stuck[]): Promise<void>;
  /** One from another hero hangs on the hand until it is stuck here. `landed` hears whether it was. */
  lift(one: Stuck, landed: (stuck: boolean) => void): Promise<void>;
  /** Hears about a press on one that is stuck, and where that was in px from the top left. Without one, the press was elsewhere. */
  picked?: (one?: Stuck, at?: { x: number; y: number }) => void;
}
