// How much someone hears of each kind of thing. The server reads it before it writes a notice, both interfaces follow what it wrote, and the new one sets it.
import * as v from 'valibot';

/** Said and kept, only kept, or neither. */
export const hows = ['say', 'keep', 'off'] as const;
export type How = (typeof hows)[number];
export const noticeKinds = ['reactions', 'tips', 'friends', 'plans', 'near', 'requests', 'reports', 'new', 'episodes', 'sync', 'notices'] as const;
export type NoticeKind = (typeof noticeKinds)[number];
/** What is kept for the notices of the server. Everything that is not in here, like an invite for right now, trouble or a new sign-in, is always said. */
const kinds: Record<string, NoticeKind> = {
  reaction: 'reactions', 'word-reply': 'reactions', recommendation: 'tips', 'friend-accepted': 'friends', 'profile-ask': 'friends', planning: 'plans', 'friend-near': 'near',
  request: 'requests', 'request-bump': 'requests', 'request-remove': 'requests', 'home-request': 'requests', report: 'reports', 'report-told': 'reports', availability: 'new', 'new-week': 'episodes', sync: 'sync', administrator: 'notices',
  'club-news': 'plans', 'club-reply': 'reactions',
};
export const noticeKindOf = (kind: string): NoticeKind | undefined => kinds[kind];
/** The classic interface has a switch for these, under the name the server gives them. Off there is off here. */
export const switched: Partial<Record<NoticeKind, 'reaction' | 'recommendation' | 'friend-accepted'>> = { reactions: 'reaction', tips: 'recommendation', friends: 'friend-accepted' };

/** Someone whose things of one kind are only kept, with their name as it was. */
export type Fewer = { kind: NoticeKind; id: string; name: string };
export type NoticeSettings = { how?: Partial<Record<NoticeKind, How>>; fewer?: Fewer[] };
export const noticeSettingsSchema = v.object({
  how: v.optional(v.partial(v.strictObject(Object.fromEntries(noticeKinds.map((kind) => [kind, v.picklist(hows)])) as Record<NoticeKind, v.PicklistSchema<typeof hows, undefined>>))),
  fewer: v.optional(v.pipe(v.array(v.strictObject({ kind: v.picklist(noticeKinds), id: v.pipe(v.string(), v.uuid()), name: v.pipe(v.string(), v.maxLength(160)) })), v.maxLength(200))),
});
type Settings = { notices?: NoticeSettings; social?: { notifications?: Partial<Record<string, boolean>> } };

/** What someone chose for a kind. Until then everything is said. */
export function howOf({ notices, social }: Settings, kind: NoticeKind): How {
  // What someone set for requests before there were reports counts for those too.
  const now = notices?.how?.[kind] ?? (kind === 'reports' ? notices?.how?.requests : undefined) ?? 'say', name = switched[kind];
  if (!name) return now;
  if (social?.notifications?.[name] === false) return 'off';
  // Switched on again in the classic interface.
  return now === 'off' ? 'say' : now;
}
/** What happens to one notice. `actor` is who it is from. */
export function heard(settings: Settings, name: string, actor?: string): How {
  const kind = noticeKindOf(name);
  if (!kind) return 'say';
  const how = howOf(settings, kind);
  return how === 'say' && actor && settings.notices?.fewer?.some((one) => one.kind === kind && one.id === actor) ? 'keep' : how;
}

/** The ready sets. */
export const sets = {
  everything: () => 'say',
  calm: (kind) => (['plans', 'near', 'requests', 'reports', 'friends'].includes(kind) ? 'say' : 'keep'),
  silent: () => 'keep',
} satisfies Record<string, (kind: NoticeKind) => How>;
export type NoticeSet = keyof typeof sets;
export const setOf = (settings: Settings) => (Object.keys(sets) as NoticeSet[]).find((name) => noticeKinds.every((kind) => (sets[name] as (kind: NoticeKind) => How)(kind) === howOf(settings, kind)));
