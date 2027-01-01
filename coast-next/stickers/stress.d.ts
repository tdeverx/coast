import type { Stickers } from './scene.js';
import type { Stuck, Title } from './sheets';
export type Look = { fps: number; late: number; cost: number };
export type Held = Look & { n: number; opens: number; share: number; seen: number };
export function many(n: number, titles: Title[], finishFor: (id: string) => string): Stuck[];
export function hold(stickers: Stickers, on: boolean): void;
export function pressed(stickers: Stickers, ones: Stuck[], ms?: number): Promise<Held>;
export function apart(stickers: Stickers, ones: Stuck[], ms?: number): Promise<Look>;
export function alone(stickers: Stickers, on: boolean): void;
