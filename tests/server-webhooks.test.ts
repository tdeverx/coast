import { expect, test } from 'bun:test';
import { addressOf, letterOf, linesOf } from '../src/lib/server/webhooks/formats';
import type { Format, News } from '../src/lib/webhooks/model';
import { blank, bodyOf, changesOf, good, stateOf, turned } from '../src/next/settings/backstage/webhooks';

const news: News = { kind: 'arrivals', title: '2 new on the server', lines: ['Harbour *Lights* (2021)', 'Keepers, 3 episodes'], path: '/library' };
const at = new Date('2026-12-28T10:00:00Z'), site = new URL('https://coast.example');
const letter = (format: Format, address: string, secret: string | null = null, what = news, home = false) => { const { url, headers, body } = letterOf(format, addressOf(format, address, home), secret, what, { id: 'one', at, site, sign: (key, stamp, text) => `${key}/${stamp.length}/${text.length}` }); return { to: url.href, headers, body: JSON.parse(body) }; };
const refused = (format: Format, address: string, home = false, ports?: number[]) => { try { addressOf(format, address, home, ports); return ''; } catch (cause) { return (cause as Error).message; } };

test('each kind gets the news the way it reads it', () => {
  expect(letter('ntfy', 'https://ntfy.sh/coast-news', 'tk_1')).toEqual({ to: 'https://ntfy.sh/', headers: { 'content-type': 'application/json', authorization: 'Bearer tk_1' },
    body: { topic: 'coast-news', title: news.title, message: news.lines.join('\n'), priority: 3, click: 'https://coast.example/library' } });
  expect(letter('ntfy', 'https://home.example/push/coast').to).toBe('https://home.example/push/');
  expect(letter('gotify', 'https://gotify.example/', 'A1')).toEqual({ to: 'https://gotify.example/message', headers: { 'content-type': 'application/json', 'x-gotify-key': 'A1' },
    body: { title: news.title, message: news.lines.join('\n'), priority: 4, extras: { 'client::notification': { click: { url: 'https://coast.example/library' } } } } });
  expect(letter('gotify', 'https://example.com/gotify/message', 'A1').to).toBe('https://example.com/gotify/message');
  expect(letter('home-assistant', 'http://homeassistant.lan:8123/api/webhook/coast', null, news, true)).toEqual({ to: 'http://homeassistant.lan:8123/api/webhook/coast', headers: { 'content-type': 'application/json' },
    body: { id: 'one', kind: 'arrivals', title: news.title, message: news.lines.join('\n'), lines: news.lines, url: 'https://coast.example/library', at: at.toISOString() } });
  const { headers, body } = letter('other', 'https://hooks.example/in?room=1', 'key');
  expect(headers['x-coast-signature']).toBe(`sha256=key/10/${JSON.stringify(body).length}`);
});
test('what a title says is only text in Discord, and calls nobody', () => {
  const { to, body } = letter('discord', 'https://discord.com/api/webhooks/123/a-b_c', null, { ...news, title: '@everyone [look](https://x.example)' });
  expect(to).toBe('https://discord.com/api/webhooks/123/a-b_c');
  expect(body.allowed_mentions).toEqual({ parse: [] });
  expect(body.embeds[0].title).toBe('\\@everyone \\[look\\]\\(https://x.example\\)');
  expect(body.embeds[0].description).toStartWith('Harbour \\*Lights\\* \\(2021\\)');
});
test('ten lines at the most, each of them short, and trouble is louder', () => {
  const lines = linesOf({ lines: Array.from({ length: 40 }, () => 'é'.repeat(400)) });
  expect(lines).toHaveLength(11); expect(lines.at(-1)).toBe('and 30 more');
  expect(new TextEncoder().encode(lines.join('\n')).length).toBeLessThan(4096);
  expect(letter('ntfy', 'https://ntfy.sh/x', null, { kind: 'trouble', title: 'The backup didn’t work', lines: [], path: '/' }).body).toEqual({ topic: 'x', priority: 4, message: 'The backup didn’t work', click: 'https://coast.example/' });
});
test('an address has to be one of its kind, and private unless it stays at home', () => {
  expect(refused('other', 'http://hooks.example/x')).toContain('https://');
  expect(refused('other', 'http://hooks.example/x', true)).toBe('');
  expect(refused('other', 'https://hooks.example:5432/x')).toContain('Port 5432');
  expect(refused('other', 'https://hooks.example:5432/x', false, [5432])).toBe('');
  expect(refused('other', 'https://me:word@hooks.example/x')).not.toBe('');
  expect(refused('other', 'file:///etc/passwd')).not.toBe('');
  expect(refused('discord', 'https://discord.com.evil.example/api/webhooks/1/a')).not.toBe('');
  expect(refused('discord', 'https://discord.com/channels/1/2')).not.toBe('');
  expect(refused('ntfy', 'https://ntfy.sh/')).toContain('topic');
  expect(refused('home-assistant', 'https://ha.example/')).toContain('/api/webhook/');
});
test('the form keeps what was typed for one kind away from another', () => {
  const hook = { ...blank(), format: 'gotify' as const, name: 'Gotify', address: ' https://g.example ', secret: 'A1', home: true };
  expect(good(hook)).toBe(true); expect(good({ ...hook, secret: '' })).toBe(false);
  expect(turned(hook, 'discord')).toMatchObject({ name: 'Discord', secret: '', home: false });
  expect(turned({ ...hook, name: 'My phone' }, 'ntfy')).toMatchObject({ name: 'My phone', home: true });
  expect(bodyOf({ ...hook, secret: '' })).not.toHaveProperty('secret'); expect(bodyOf(hook).address).toBe('https://g.example');
  expect(changesOf({ address: '', secret: '', home: true }, { home: true })).toEqual({});
  expect(stateOf({ on: true, wrong: 'No' })).toBe('Needs a look');
});
