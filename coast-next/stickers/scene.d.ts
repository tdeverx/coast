import type { Sheet, Stuck } from './sheets';
export class Stickers {
  constructor(options: { first: [Sheet, Sheet]; more: () => Sheet; art: (id: string) => Promise<HTMLCanvasElement>; stuck: Stuck[]; told: (now: { stuck: Stuck[]; hand: boolean }) => void });
  on(host: HTMLElement): () => void;
  /** Lays another sheet on top. */
  bring(sheet: Sheet): Promise<void>;
  /** What everything still on a sheet is printed on. Without one, each has its own. */
  print(finish?: string): void;
  dark(is: boolean): void;
  /** Takes everything off the wall. Only a demo can. */
  clear(): void;
}
