import { expect, test } from 'bun:test';
import { kit, letterParts } from '../src/lib/server/mail/letter';
import { addressLetter, changedLetter, confirmLetter, inviteLetter, newSignInLetter, signInLetter, testLetter } from '../src/lib/server/mail/letters';

const at = 'https://coast.example/', place = { device: 'Firefox on Linux', address: '203.0.113.7' };
const all = {
  invite: inviteLetter('Rowan', { code: 'K7QP M3XD', href: at, until: new Date('2027-01-03'), face: 'AAAA' }), signIn: signInLetter('ada', '123456', at), confirm: confirmLetter('ada', '123456', 'finish signing in'),
  address: addressLetter('ada', place, '123456', at), signedIn: newSignInLetter('ada', place, at), password: changedLetter('ada', 'password', at), moved: changedLetter('ada', 'address', at), step: changedLetter('ada', 'step', at), test: testLetter(),
};

test('an email says the same as words and as a page, and what someone typed stays text', () => {
  const { text, html } = letterParts(addressLetter('<b>Ada</b> & co', place, '123456', 'https://coast.example/#confirm=a"b'), 'coast.example');
  expect(text).toBe('Is this your address?\n\nType this code in Coast or press the button.\n\n123456\n\nAccount: <b>Ada</b> & co\nDevice: Firefox on Linux\nIP address: 203.0.113.7\n\nConfirm address: https://coast.example/#confirm=a"b\n\nWorks for 30 minutes. Not you? You can ignore this email.\n\nCoast on coast.example\n');
  expect(html).toContain('&lt;b&gt;Ada&lt;/b&gt; &amp; co'); expect(html).not.toContain('<b>Ada');
  expect(html).toContain('href="https://coast.example/#confirm=a&quot;b"');
});
test('every email carries exactly the pictures it shows, and loads nothing', () => {
  for (const letter of Object.values(all)) {
    const { html, attachments } = letterParts(letter, 'coast.example'), shown = new Set([...html.matchAll(/cid:([a-z-]+)/g)].map(([, cid]) => cid!));
    expect([...shown].sort()).toEqual(attachments.map(({ cid }) => String(cid)).sort());
    expect(html).not.toMatch(/(?:src=|url\()["']?https?:/); expect(html).not.toContain('<script');
    expect(attachments.reduce((sum, { content }) => sum + String(content).length, html.length)).toBeLessThan(100_000);
  }
});
test('a code still copies as one number, and only an invite has a face', () => {
  expect(letterParts(all.signIn).html.replace(/<style>.*<\/style>/s, '').replace(/<\/?span[^>]*>/g, '')).toContain('123456');
  expect(Object.values(all).filter((letter) => letterParts(letter).html.includes('cid:face'))).toEqual([all.invite]);
});
test('emails have the values of the kit', async () => {
  const tokens = await Bun.file('coastal/tokens/tokens.css').text(), first = (name: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens)![1]!, last = (name: string) => [...tokens.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, 'g'))].at(-1)![1]!;
  expect(kit).toEqual({ ink: first('ink'), rest: parseInt(first('opacity-rest')) / 100, quiet: parseInt(first('opacity-shade')) / 100, nest: parseInt(first('space-nest')), gap: parseInt(first('space-gap')), edge: parseInt(first('space-edge')),
    radius: parseInt(first('radius')), control: parseInt(first('size-control')), hero: last('text-hero').replace(' var(--font)', ''), long: first('text-hero-long').replace(' var(--font)', ''), title: first('text-title').replace(' var(--font)', ''),
    body: first('text-body').replace(' var(--font)', ''), read: first('text-read').replace(' var(--font)', ''), small: first('text-small').replace(' var(--font)', '') });
});
