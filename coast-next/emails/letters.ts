import morgan from '../../coastal/reference/faces/morgan.svg?inline';
import rowan from '../../coastal/reference/faces/rowan.svg?inline';
import type { SkyName } from '../../coastal/tokens/sky';

/** What a letter says, without a word on how it looks. The first six are what `src/lib/server` sends today, said shorter. */
export type Letter = {
  id: string; label: string; subject: string;
  /** The one thing it says, large, and the sentence under it. */
  title: string; line: string;
  code?: string; button?: string;
  /** An invite is a ticket: the code on it, and what is on the part that tears off. */
  ticket?: { code: string; once: string; until: string };
  /** Until when it works, and what to do when it was somebody else. */
  after?: string;
  /** Shorter ways to say `line` and `after`, for a look that shows the facts under them. */
  brief?: { line?: string; after?: string };
  who: { name: string; art: string };
  /** The same as facts, for a look that shows them in rows. */
  facts: [string, string][];
  /** What the weather over the sea says about it, and the colour for it. */
  sky: SkyName; tone: 'accent' | 'ink' | 'warning' | 'info' | 'success' | 'danger';
};
const me = { name: 'Morgan', art: morgan }, from = { name: 'Rowan', art: rowan };
export const letters: Letter[] = [
  { id: 'invite', label: 'Invite', subject: 'Rowan invited you to Coast', title: 'Rowan invited you to Coast', line: 'To watch together.', button: 'Join Coast', ticket: { code: 'K7QP M3XD', once: 'Works once', until: 'Until 3 January' }, who: from,
    facts: [['From', 'Rowan'], ['Works', 'Once'], ['Until', '3 January']], sky: 'dawn', tone: 'accent' },
  { id: 'code', label: 'Sign in', subject: 'Sign in to Coast', title: 'Sign in as Morgan', line: 'Type this code, or press the button.', code: '482 913', button: 'Sign in', after: 'Works once, for ten minutes. If you didn’t ask for it, leave it: nobody gets in without it.', who: me,
    facts: [['For', 'Morgan'], ['Works', 'Once, for ten minutes']], sky: 'dusk', tone: 'ink' },
  { id: 'second', label: 'Second step', subject: 'Your code for Coast', title: 'Is this you?', line: 'Someone signed in as Morgan with the right password. If that’s you, type this code.', code: '073 548', after: 'Works for ten minutes. If it wasn’t you, change your password: someone knows it.', who: me,
    facts: [['For', 'Morgan'], ['Works', 'For ten minutes']], sky: 'night', tone: 'warning' },
  { id: 'new', label: 'New device', subject: 'New sign-in to Coast', title: 'New sign-in', line: 'Morgan was signed in on a device Coast hasn’t seen before: Firefox on Windows.', button: 'Look at your devices', after: 'If that was you, there’s nothing to do.', brief: { line: 'On a device Coast hasn’t seen before.' }, who: me,
    facts: [['Who', 'Morgan'], ['Device', 'Firefox on Windows'], ['When', 'Today, 21:40']], sky: 'night', tone: 'warning' },
  { id: 'address', label: 'Your address', subject: 'Is this your address?', title: 'Is this your address?', line: 'Morgan on Coast wants to use it. If that’s you, type this code there.', code: '615 200', button: 'Confirm this address', after: 'Works for half an hour. If it wasn’t you, leave it: nothing changes.', brief: { after: 'If it wasn’t you, leave it: nothing changes.' }, who: me,
    facts: [['Who', 'Morgan'], ['Works', 'For half an hour']], sky: 'clear', tone: 'info' },
  { id: 'changed', label: 'Changed', subject: 'Your password on Coast changed', title: 'Your password changed', line: 'Every other device has to sign in again.', button: 'Look at your devices', after: 'If that was you, there’s nothing to do.', who: me,
    facts: [['Who', 'Morgan'], ['Changed', 'Password'], ['When', 'Today, 21:40']], sky: 'overcast', tone: 'danger' },
  { id: 'test', label: 'Test', subject: 'Coast can send email', title: 'Coast can send email', line: 'This is the test from your server. Nothing else to do.', who: me,
    facts: [['Mail server', 'Works']], sky: 'clear', tone: 'success' },
];
