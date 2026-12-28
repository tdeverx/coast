// Which emails someone can choose, beside those about their own account. All of them are off until they turn them on.
import * as v from 'valibot';
import type { Feature } from '#lib/features.js';

type About = { label: string; line: string; group: string; /** Without this one there is nothing to tell. */ needs?: Feature; /** Only for whoever helps to run the server. */ admin?: true };
const friends = 'From friends', titles = 'Movies and shows', you = 'Yours', server = 'For admins';
export const emails = {
  parties: { label: 'Parties', line: 'You’re asked, or it starts in 1 hour', group: friends, needs: 'parties' },
  friends: { label: 'New friends', line: 'Someone wants to be friends', group: friends, needs: 'social' },
  tips: { label: 'Recommendations', line: 'Once a day, all together', group: friends, needs: 'social' },
  near: { label: 'Catching up', line: 'A friend is 2 episodes behind you', group: friends, needs: 'social' },
  requests: { label: 'Your requests', line: 'Approved, ready or not for now', group: titles, needs: 'requests' },
  later: { label: 'Kept for later', line: 'Once a day, when they’re here', group: titles },
  access: { label: 'Your access', line: 'It changes, or ends soon', group: you },
  accounts: { label: 'Your services', line: 'One signed you out', group: you },
  homes: { label: 'Homes', line: 'Someone asks you in, or hands you theirs', group: you },
  notices: { label: 'From whoever runs it', line: 'News and tips', group: you },
  automations: { label: 'Automations', line: 'What yours have to say', group: you },
  waiting: { label: 'People wait for you', line: 'Once a day, all together', group: server, admin: true },
  trouble: { label: 'Something is broken', line: 'After 1 hour, and when it works again', group: server, admin: true },
} as const satisfies Record<string, About>;
export type EmailKind = keyof typeof emails;
export const emailKinds = Object.keys(emails) as EmailKind[];
export const aboutEmail = (kind: EmailKind): About => emails[kind];

/** Everything of a week or a month in one email. */
export const newsletters = ['off', 'week', 'month'] as const;
export type Newsletter = (typeof newsletters)[number];
export type EmailChoices = { kinds?: EmailKind[]; news?: Newsletter };
export const emailChoicesSchema = v.partial(v.strictObject({
  kinds: v.pipe(v.array(v.picklist(emailKinds)), v.maxLength(emailKinds.length), v.transform((all) => emailKinds.filter((kind) => all.includes(kind)))),
  news: v.picklist(newsletters),
}));
/** Since when each is on. What happened before that is not told any more. */
export type EmailsSince = Partial<Record<EmailKind | 'news', string>>;
export const chosenEmails = (settings: { emails?: EmailChoices }) => settings.emails?.kinds ?? [];
/** Keeps the moment of what stays on, and says now for what is new. */
export function emailsSince(before: EmailChoices | undefined, since: EmailsSince | undefined, next: EmailChoices, now = new Date()): EmailsSince {
  const at = now.toISOString(), on = [...(next.kinds ?? []), ...(next.news && next.news !== 'off' ? ['news' as const] : [])];
  const was = (one: (typeof on)[number]) => (one === 'news' ? before?.news === next.news : before?.kinds?.includes(one));
  return Object.fromEntries(on.map((one) => [one, (was(one) && since?.[one]) || at]));
}
/** `ready`: they come. `confirm`: the address has to be shown to be theirs first. `none`: this server sends no email. */
export type EmailState = { state: 'ready' | 'confirm' | 'none' };
