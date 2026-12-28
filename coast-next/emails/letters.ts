import morgan from '../../coastal/reference/faces/morgan.svg?inline';
import rowan from '../../coastal/reference/faces/rowan.svg?inline';
import type { SkyName } from '../../coastal/tokens/sky';
import type { Letter as Sent } from '../../src/lib/server/mail/letter';
import { addressLetter, changedLetter, confirmLetter, inviteLetter, newSignInLetter, signInLetter, testLetter } from '../../src/lib/server/mail/letters';

/** An email as Coast sends it (`sent`, from `src/lib/server/mail`), and what the looks that weren't picked need besides. */
export type Letter = Omit<Sent, 'facts' | 'face' | 'link'> & {
  id: string; label: string; sent: Sent; button?: string;
  who: { name: string; art: string };
  /** As facts, for a look that shows them in rows. */
  facts: [string, string][];
  sky: SkyName; tone: 'accent' | 'ink' | 'warning' | 'info' | 'success' | 'danger';
};
const me = { name: 'Morgan', art: morgan }, from = { name: 'Rowan', art: rowan }, at = 'https://watch.example/', mac = { device: 'Safari on Mac', address: '203.0.113.7' }, windows = { device: 'Firefox on Windows', address: '203.0.113.7' };
const one = (id: string, label: string, sent: Sent, tone: Letter['tone'], facts = sent.facts ?? [], who = me): Letter => ({ ...sent, id, label, sent, tone, facts, who, button: sent.link?.text, code: sent.code?.replace(/^(...)/, '$1 ') });
/** All seven. "Your account changed" and "Confirm it’s you" say what it is about, so those are here once for each. */
export const letters: Letter[] = [
  one('invite', 'Invite', inviteLetter('Rowan', { code: 'K7QP M3XD', href: at, until: new Date('2027-01-03') }), 'accent', [['From', 'Rowan'], ['Works', 'Once'], ['Until', '3 January']], from),
  one('code', 'Sign in', signInLetter('Morgan', '482913', at), 'ink', [['Account', 'Morgan'], ['Works', 'Once, for 10 minutes']]),
  one('confirm', 'Confirm it’s you', confirmLetter('Morgan', '073548', 'finish signing in'), 'warning', [['Account', 'Morgan'], ['Works', 'For 10 minutes']]),
  one('address', 'Your address', addressLetter('Morgan', mac, '615200', at), 'info'),
  one('new', 'New sign-in', newSignInLetter('Morgan', windows, at), 'warning'),
  one('password', 'Password changed', changedLetter('Morgan', 'password', at), 'danger'),
  one('moved', 'Address changed', changedLetter('Morgan', 'address', at), 'danger'),
  one('off', 'Second step off', changedLetter('Morgan', 'step', at), 'danger'),
  one('test', 'Test', testLetter(), 'success', [['Mail server', 'Works']]),
];
