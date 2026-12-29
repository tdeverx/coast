import type { Stuck } from './sheets';
type One = { id: string; art: string; holo: boolean };
export class Stickers {
  constructor(options: { sheets: One[][]; stuck: Stuck[]; told: (now: { stuck: Stuck[]; hand: boolean }) => void });
  on(host: HTMLElement): () => void;
  /** Takes everything off the wall. Only a demo can. */
  clear(): void;
}
