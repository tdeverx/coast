import type { CardOf, Show } from '../shows';
export type Printed = { card: CardOf; show: Show; finish: string; hidden?: boolean; rarity?: string };
export type Pack = { id: string; art: string; wide: string; logo?: string; title?: string; tint: string; says: string; seal?: [string, string]; slot: () => HTMLElement | undefined };
export class Table {
  on(host: HTMLElement): () => void;
  readonly canvas: HTMLCanvasElement;
  clear(): void;
  behind(url: string, much?: number): Promise<void>;
  /** What a hand on it does now. */
  down?: () => void;
  wake(): void;
  shelf(packs: Pack[], onpick: (id: string) => void): Promise<void>;
  laid?: () => void;
  open(id: string, what: Pack, prints: Printed[]): Promise<true | undefined>;
  pullAll?: () => void;
  out(list: Printed[]): Promise<void>;
  shown: number;
  next(): Promise<void>;
  show(what: Printed): Promise<void>;
  reveal(): Promise<void>;
  fuse(what: Printed, finish: string): Promise<void>;
  trade(mine: Printed, theirs: Printed): Promise<void>;
  hold(url: string, wide: number, at?: { x: number; y: number }): Promise<void>;
  turnHeld(by: number): void;
  press(): Promise<{ x: number; y: number; turn: number } | undefined>;
  let(): void;
}
