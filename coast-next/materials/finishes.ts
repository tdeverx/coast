// What someone set the two materials to, as the kit takes it. The settings themselves are in settings/yours.ts.
import { type Finish, type Slot, type Tint } from '../../coastal';
import type { Value } from '../settings/kinds';

export const finishOf = (now: Record<string, Value>, slot: Slot): Finish => ({
  kind: now[slot] as Finish['kind'], tinted: now[`${slot}-tinted`] as boolean, blur: now[`${slot}-blur`] as number, opacity: now[`${slot}-opacity`] as number,
});
export const tintOf = (now: Record<string, Value>) => now['material-tint'] as Tint;
