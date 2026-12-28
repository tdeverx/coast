import type { Letter } from './letter';

/**
 * What Coast's emails say, all of them. They speak the same way: the title says what it is, the line what to do, and the small words how long it works
 * and what to do when it was somebody else. Numbers are digits and nothing is said twice.
 */
const ours = 'If this was you, there’s nothing to do.', ignore = 'Not you? You can ignore this email.';
type Link = string | undefined;
const link = (text: string, href: Link) => (href ? { link: { text, href } } : {});
/** Where someone was, as Coast knows it. */
export type Place = { device: string; address: string | null };
const placed = (account: string, { device, address }: Place): Letter['facts'] => [['Account', account], ['Device', device], ...(address ? [['IP address', address] as [string, string]] : [])];

export const inviteLetter = (from: string, { code, href, until, face }: { code: string; href: string; until: Date; face?: string }): Letter => ({
  subject: `${from} invited you to Coast`, title: `${from} invited you to Coast`, line: 'Watch movies and shows together.', sky: 'dawn', face,
  ticket: { code, once: 'Works once', until: `Until ${until.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` },
  ...link('Join Coast', href), after: `Don’t know ${from}? You can ignore this email.` });
export const signInLetter = (account: string, code: string, href: string): Letter => ({
  subject: 'Sign in to Coast', title: `Sign in as ${account}`, line: 'Type this code or press the button.', sky: 'dusk', code, ...link('Sign in', href), after: `Works once, for 10 minutes. ${ignore}` });
/** For the second step, and before someone changes how they get in. Either way whoever asks is past the password or signed in already. */
export const confirmLetter = (account: string, code: string, to: 'finish signing in' | 'change how you sign in', password = true): Letter => ({
  subject: 'Confirm it’s you', title: 'Confirm it’s you', line: `Type this code to ${to} as ${account}.`, sky: 'night', code,
  after: `Works for 10 minutes. Not you? ${password ? 'Someone may know your password, so change it.' : 'Don’t give this code to anyone.'}` });
export const addressLetter = (account: string, place: Place, code: string, href: string): Letter => ({
  subject: 'Is this your address?', title: 'Is this your address?', line: 'Type this code in Coast or press the button.', sky: 'clear', code, facts: placed(account, place),
  ...link('Confirm address', href), after: `Works for 30 minutes. ${ignore}` });
export const newSignInLetter = (account: string, place: Place, href: Link): Letter => ({
  subject: 'New sign-in to Coast', title: 'New sign-in', line: 'On a device Coast hasn’t seen before.', sky: 'night', facts: placed(account, place), ...link('Check your devices', href), after: ours });
/** Something about who gets in is different now. The subject says what, so nobody has to open it to know. */
export const changedLetter = (account: string, what: 'password' | 'address' | 'step', href: Link): Letter => ({
  title: 'Your account changed', sky: 'overcast', ...link(what === 'step' ? 'Open Security' : 'Check your devices', href),
  ...(what === 'password' ? { subject: 'Your Coast password changed', line: 'You’ll need your new password next time you sign in.', facts: [['Account', account], ['Password', 'Changed'], ['Other devices', 'Signed out']], after: ours }
    : what === 'address' ? { subject: 'Your Coast address changed', line: 'Emails from Coast no longer come here.', facts: [['Account', account], ['Email address', 'Changed']], after: ours }
      : { subject: 'Your second step on Coast is off', line: 'You can turn your second step on again under Security.', facts: [['Account', account], ['Second step', 'Off'], ['Turned off by', 'An admin']] }) });
export const testLetter = (): Letter => ({ subject: 'Email from Coast works', title: 'Email works', line: 'Coast can now send invites, codes and sign-in alerts.', sky: 'clear' });
