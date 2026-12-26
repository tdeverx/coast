// What every idea needs to know about a theme, and nothing about how it looks.
import type { Finish, Slot, Theme, Tint } from '../../coastal';
import { colourOf } from '../../coastal/materials/theme';
import { extras, plain, tinting, tints } from '../../coastal/plain';
import { from } from '../for-you/media';
import { slots } from '../materials/slots';

export { colourOf, extras, plain, slots, tinting };
export const tintNames = Object.keys(tints) as Tint[];
export const said = (word: string) => word[0]!.toUpperCase() + word.slice(1);
/** How much of its colour a finish has, whatever it is made of. */
export const muchOf = (finish: Finish) => (finish.kind === 'glass' ? finish.amount : finish.opacity);
export const withMuch = (finish: Finish, much: number): Partial<Finish> => (finish.kind === 'glass' ? { amount: Math.round(much) } : { opacity: Math.round(much) });
/** A finish as a colour a page can paint, for a small sign of it where real glass would be too much. Never less than a little, so a clear one still shows. */
export const paint = (finish: Finish, least = 14) => `color-mix(in srgb, ${colourOf(finish.tint)} ${Math.max(least, muchOf(finish))}%, transparent)`;
/** A theme in which all three are one finish, to show that one alone. */
export const allOf = (finish: Finish): Theme => ({ primary: finish, secondary: finish, controls: finish });
/** The sliders a finish has beyond its colour. */
export const lights = ['border', 'gradient', 'shadow'] as const;
export const pictures = from(0).map(({ wide, tall, name }) => ({ wide, tall, name }));
export const pictureFor = (i: number) => pictures[i % pictures.length]!;
export type { Finish, Slot, Theme, Tint };
