// What someone set the materials to, as the kit takes it. The settings themselves are in settings/yours.ts.
import type { Finish, Slot, Tint } from '../../coastal';
import type { Value } from '../settings/kinds';

export const finishOf = (now: Record<string, Value>, slot: Slot): Finish => ({
  kind: now[slot] as Finish['kind'], tint: now[`${slot}-tint`] as Tint, blur: now[`${slot}-blur`] as number, opacity: now[`${slot}-opacity`] as number,
  amount: now[`${slot}-amount`] as number, border: now[`${slot}-border`] as number, gradient: now[`${slot}-gradient`] as number, shadow: now[`${slot}-shadow`] as number,
});
