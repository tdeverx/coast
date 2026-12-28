import morgan from '../../coastal/reference/faces/morgan.svg?inline';
import rowan from '../../coastal/reference/faces/rowan.svg?inline';
import type { SkyName } from '../../coastal/tokens/sky';

/** What a letter says, without a word on how it looks. These are all that `src/lib/server` sends today, said shorter. */
export type Letter = {
  id: string; label: string; subject: string;
  /** The one thing it says, large, and the sentence under it. */
  title: string; line: string;
  code?: string; button?: string;
  /** An invite is a ticket: the code on it, and what is on the part that tears off. */
  ticket?: { code: string; once: string; until: string };
  /** Until when it works, and what to do when it was somebody else. */
  after?: string;
  /** A shorter way to say `line`, for a look that shows the facts under them. */
  brief?: { line: string };
  who: { name: string; art: string };
  /** The same as facts, for a look that shows them in rows. */
  facts: [string, string][];
  /** What the weather over the sea says about it, and the colour for it. */
  sky: SkyName; tone: 'accent' | 'ink' | 'warning' | 'info' | 'success' | 'danger';
};
const me = { name: 'Morgan', art: morgan }, from = { name: 'Rowan', art: rowan };
/**
 * How they speak, the same in all of them: the title says what it is, the line what to do, the small words how long it works and what to do when it wasn't you.
 * Numbers are digits, nothing is said twice, and the account is called by its name once.
 */
export const letters: Letter[] = [
  { id: 'invite', label: 'Invite', subject: 'Rowan invited you to Coast', title: 'Rowan invited you to\u00a0Coast', line: 'Watch movies and shows together.', button: 'Join Coast', ticket: { code: 'K7QP M3XD', once: 'Works once', until: 'Until 3 January' }, after: 'Don’t know Rowan? You can ignore this email.', who: from,
    facts: [['From', 'Rowan'], ['Works', 'Once'], ['Until', '3 January']], sky: 'dawn', tone: 'accent' },
  { id: 'code', label: 'Sign in', subject: 'Sign in to Coast', title: 'Sign in as Morgan', line: 'Type this code or press the button.', code: '482 913', button: 'Sign in', after: 'Works once, for 10 minutes. Not you? You can ignore this email.', who: me,
    facts: [['Account', 'Morgan'], ['Works', 'Once, for 10 minutes']], sky: 'dusk', tone: 'ink' },
  { id: 'second', label: 'Second step', subject: 'Finish signing in to Coast', title: 'Finish signing in', line: 'Type this code to sign in as Morgan.', code: '073 548', after: 'Works for 10 minutes. Not you? Someone knows your password, so change it.', who: me,
    facts: [['Account', 'Morgan'], ['Works', 'For 10 minutes']], sky: 'night', tone: 'warning' },
  { id: 'prove', label: 'Confirm', subject: 'Confirm it’s you', title: 'Confirm it’s you', line: 'Type this code to change how Morgan signs in.', code: '350 726', after: 'Works for 10 minutes. Not you? Don’t give this code to anyone.', who: me,
    facts: [['Account', 'Morgan'], ['Works', 'For 10 minutes']], sky: 'dusk', tone: 'warning' },
  { id: 'address', label: 'Your address', subject: 'Is this your address?', title: 'Is this your address?', line: 'Morgan wants to use it for Coast. Type this code there or press the button.', code: '615 200', button: 'Confirm address', after: 'Works for 30 minutes. Not you? You can ignore this email.', brief: { line: 'Type this code in Coast or press the button.' }, who: me,
    facts: [['Account', 'Morgan'], ['Device', 'Safari on Mac'], ['IP address', '203.0.113.7']], sky: 'clear', tone: 'info' },
  { id: 'new', label: 'New device', subject: 'New sign-in to Coast', title: 'New sign-in', line: 'Morgan signed in on a new device: Firefox on Windows.', button: 'Check your devices', after: 'If this was you, there’s nothing to do.', brief: { line: 'On a device Coast hasn’t seen before.' }, who: me,
    facts: [['Account', 'Morgan'], ['Device', 'Firefox on Windows'], ['IP address', '203.0.113.7']], sky: 'night', tone: 'warning' },
  { id: 'changed', label: 'Password', subject: 'Your Coast password changed', title: 'Your password changed', line: 'You’ll need the new one to sign in again on your other devices.', button: 'Check your devices', after: 'If this was you, there’s nothing to do.', brief: { line: 'You’ll need the new one next time you sign in.' }, who: me,
    facts: [['Account', 'Morgan'], ['Other devices', 'Signed out']], sky: 'overcast', tone: 'danger' },
  { id: 'moved', label: 'New address', subject: 'Your Coast address changed', title: 'Your address changed', line: 'Morgan uses another one now, so emails from Coast no longer come here.', button: 'Check your devices', after: 'If this was you, there’s nothing to do.', who: me,
    facts: [['Account', 'Morgan'], ['Changed', 'Email address']], sky: 'overcast', tone: 'danger' },
  { id: 'off', label: 'Second step off', subject: 'Your second step on Coast is off', title: 'Your second step is off', line: 'An admin turned it off for Morgan. You can turn it on again under Security.', button: 'Open Security', who: me,
    facts: [['Account', 'Morgan'], ['Turned off by', 'An admin']], sky: 'overcast', tone: 'danger' },
  { id: 'test', label: 'Test', subject: 'Email from Coast works', title: 'Email works', line: 'Coast can now send invites, codes and sign-in alerts.', who: me,
    facts: [['Mail server', 'Works']], sky: 'clear', tone: 'success' },
];
