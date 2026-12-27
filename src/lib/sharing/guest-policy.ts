import { avatarPacks } from '#lib/auth/home-profile.js';
import { AppError } from '#lib/server/security/errors.js';

/** How long a link for watching together stays open after the end, to say what everyone thought. */
export const togetherGraceMinutes = 60;
/** How long what someone thought still arrives once a link closed by itself. */
export const answerGraceMinutes = 60;
/** A guest whose page was not heard from for this long has left. */
export const guestAwaySeconds = 15;
export const guestNameLength = 40;
export const guestWordsLength = 500;

/** Time and sender belong to the new page. A time makes it a party, so it is for something that is watched together today. */
export function nextShare(input: { page: 'classic' | 'next'; signed: boolean; startsAt?: string; together: boolean }, now = Date.now()) {
  if (input.page !== 'next' && (input.signed || input.startsAt)) throw new AppError(400, 'Choose a valid sharing destination.');
  if (!input.startsAt) return;
  const at = Date.parse(input.startsAt);
  if (!input.together) throw new AppError(400, 'Only a link for watching together starts at a time.');
  if (at <= now || at > now + 24 * 3600000) throw new AppError(400, 'Choose a time within the next 24 hours.');
}

const pictures = new Set(avatarPacks.flatMap(({ artwork }) => artwork.map(({ image }) => image)));
/** Guests only wear pictures Coast offers, never an address of their own. */
export const guestPicture = (value: string | null | undefined) => (value && pictures.has(value) ? value : undefined);
/** One line of plain text, without the characters that hide or turn it. */
export const plainLine = (value: string) => value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, ' ').replace(/\s+/g, ' ').trim();

/** The signs a guest can answer with: the ones of the kit, which the server does not load. */
export const feltSigns = ['❤️', '😂', '😮', '😢', '👏', '🔥'] as const;
export type SharedAnswer = { stars: number; felt?: string; words?: string };
/** What the owner hears, as a title of its own. */
export function answerTitle(name: string, { stars, felt }: Pick<SharedAnswer, 'stars' | 'felt'>) {
  if (stars) return `${name} gave it ${stars} ${stars === 1 ? 'star' : 'stars'}${felt ? ` ${felt}` : ''}`;
  return felt ? `${name} felt ${felt}` : `${name} wrote back`;
}
