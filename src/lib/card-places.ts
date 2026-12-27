// Which badge stands in which corner of a card, as a person set it in the new interface. Shared by the browser and the server.
import * as v from 'valibot';

export const cardKinds = ['film', 'series', 'episode', 'album', 'book', 'game'] as const;
export type CardKind = typeof cardKinds[number];
export const cardBadgeIds = ['request', 'comes', 'left', 'behind', 'rating', 'match', 'friends', 'watched', 'saved',
  'seen', 'ends', 'soon', 'new', 'playing', 'ahead', 'planned', 'notes', 'wanted', 'join', 'popular', 'subtitles', 'finale', 'gaps', 'stopped', 'back', 'page', 'trophies', 'nearly', 'repeat', 'unheard'] as const;
export type CardBadgeId = typeof cardBadgeIds[number];
export const cardShapes = ['poster', 'wide', 'square', 'circle'] as const;

/** The badges of one corner, the first with something to say is shown. */
const corner = v.optional(v.pipe(v.array(v.picklist(cardBadgeIds)), v.maxLength(cardBadgeIds.length), v.check((ids) => new Set(ids).size === ids.length, 'A badge stands once in a corner.')));
const look = v.strictObject({
  corners: v.optional(v.strictObject({ 'top-left': corner, 'top-right': corner, 'bottom-left': corner, 'bottom-right': corner })),
  shape: v.optional(v.picklist(cardShapes)),
  caption: v.optional(v.boolean()),
});
/** Only what someone changed. A kind that is left out looks as Coast has it. */
export const cardPlacesSchema = v.strictObject({
  film: v.optional(look), series: v.optional(look), episode: v.optional(look), album: v.optional(look), book: v.optional(look), game: v.optional(look),
  /** Which badges are in colour, the same on every kind of card. */
  colours: v.optional(v.strictObject(Object.fromEntries(cardBadgeIds.map((id) => [id, v.optional(v.boolean())])) as Record<CardBadgeId, v.OptionalSchema<v.BooleanSchema<undefined>, undefined>>)),
});
export type CardPlaces = v.InferOutput<typeof cardPlacesSchema>;
