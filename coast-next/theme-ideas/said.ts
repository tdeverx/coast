// What every subtitle idea needs: how they look now, how to change that, and something to say. Nothing about how an idea looks.
import type { Tint, Wording } from '../../coastal';
import { wording } from '../../coastal/plain';
import { behinds, fonts as faces, wordingOf } from '../materials/said';
import type { Values } from '../settings/list.svelte';

export { behinds, wording };
/** Serif and Typewriter are proposed, and wait for Taylor's yes. */
export const fonts = faces.map((font) => ({ ...font, proposed: font.value !== 'coast' }));
export const lookOf = (settings: Values): Wording => wordingOf(settings.now);
export const put = (settings: Values, change: Partial<Wording>) => { for (const [part, to] of Object.entries(change)) settings.now[`said-${part}`] = part === 'size' ? Math.round(to as number) : to; };
/** A made-up film, line by line. */
export const spoken = ['You said it only lit\nwhen someone was coming home.', 'So who did it light for\nthe night the ferry went down?', 'Nobody ever asked her.', 'Then ask her now.'];
/** The preview is smaller than a film on a screen, so the words are too: this much of what they are there. */
export const small = 0.55;
export type { Tint, Wording };
