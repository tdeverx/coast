// What someone hears about how much they may play at once, and what they can ask for instead.
import { rightOf, says } from '#lib/auth/rights.js';
import { choices, picked, until as ends, type Choice } from '../../people/access';

const right = rightOf('bitrate')!;
/** Only what is more than now. No limit comes first, and the next one up after it. */
export const moreThan = (limit: number): Choice[] => choices(right, limit).filter(({ value }) => value === picked(null) || Number(value) > limit);
/** What they asked for and wait for, or when it goes back. */
export const standsOf = ({ asked, until }: { asked?: number | null; until: string | null }, now = new Date()): string | undefined =>
  asked !== undefined ? `You asked for ${asked === null ? 'no limit' : says(right, asked)}` : until ? ends(until, now) : 'Ask for more';
