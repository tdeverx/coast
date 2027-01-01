import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import type { AdminArea, AdminLevel } from '../src/lib/auth/admin-areas';
import { addressOf, isCanvas, lineOf, lines, lots, partOf, parts, sees, trailOf } from '../src/next/settings/backstage/parts';
import { server } from '../src/next/settings/list';

const only = (...open: AdminArea[]) => (area: AdminArea): AdminLevel => (open.includes(area) ? 'view' : 'hidden');

test('everything set for the server has a line in one of the parts, and every line a part', () => {
  const addresses = server.flatMap((tab) => tab.groups.map((group) => (group.id === 'joining' ? 'people/joining' : `${tab.id}/${group.id}`)));
  expect(addresses.filter((address) => !lineOf(address))).toEqual([]);
  expect(new Set(lines.map(({ id }) => id)).size).toBe(lines.length);
  expect(lines.filter(({ part }) => !parts.some(({ id }) => id === part))).toEqual([]);
});
test('back leads through the part something stands in, and never through one page twice', () => {
  expect(trailOf('')).toEqual([]);
  expect(trailOf('people')).toEqual(['people']);
  expect(trailOf('activity')).toEqual(['activity']);
  expect(trailOf('server/backup')).toEqual(['server', 'server/backup']);
  expect(trailOf('people/invites/1')).toEqual(['people', 'people/invites', 'people/invites/1']);
  expect(trailOf('people/person/1/picture')).toEqual(['people', 'people/person/1', 'people/person/1/picture']);
  expect(trailOf('services/webhook-1')).toEqual(['messages', 'services/webhook-1']);
  // What an automation is about is only known once they are here.
  expect(trailOf('automations/queue')).toEqual(['automations', 'automations/queue']);
  expect(trailOf('automations/queue', () => 'requests')).toEqual(['requests', 'automations/queue']);
});
test('settings that stand right in their part have that part for a page', () => {
  expect(trailOf('people/joining')).toEqual(['people']);
  expect(trailOf('server/plays')).toEqual(['playback']);
  expect(trailOf('services/facts')).toEqual(['library']);
  const groups = new Map(server.flatMap((tab) => tab.groups.map((group) => [group.id, group.name])));
  for (const { id, label } of lines.filter(({ inside }) => inside)) expect(groups.get(id.split('/')[1]!)).toBe(label);
});
test('every part has one place on the first page', () => {
  expect(lots.flatMap(({ parts }) => parts).sort()).toEqual(parts.map(({ id }) => id).sort());
});
test('the addresses in emails and notes keep leading somewhere', () => {
  for (const [path, address] of [['', ''], ['people', 'people'], ['services', 'services'], ['server', 'server'], ['now', ''], ['playing', 'playback'], ['upkeep', 'server'], ['library', 'library'], ['messages', 'messages'], ['automations', 'automations'], ['activity', 'activity'], ['people/person/1', 'people/person/1'], ['services/jellyfin', 'services/jellyfin'], ['server/mail', 'server/mail'], ['nonsense/1', ''], ['nonsense', '']] as const) expect(addressOf(path.split('/'))).toBe(address);
});
test('only one automation is a page, everything else opens in the sidebar', () => {
  expect(isCanvas(['automations', 'queue'])).toBe(true);
  expect(isCanvas(['server', 'awards'])).toBe(true);
  for (const path of ['', 'automations', 'automations/waiting', 'people/everyone', 'server/backup']) expect(isCanvas(path.split('/'))).toBe(false);
});
test('an admin sees the parts with something in them that the owner left open', () => {
  const seen = (...open: AdminArea[]) => parts.filter(({ id }) => sees(id, only(...open))).map(({ id }) => id);
  expect(seen()).toEqual([]);
  expect(sees('activity', only())).toBe(true);
  expect(seen('people')).toEqual(['people']);
  expect(seen('services')).toEqual(['library', 'messages', 'services']);
  expect(sees('services/facts', only('services'))).toBe(false);
  expect(sees('services/facts', only('services', 'server'))).toBe(true);
  expect(seen('automations')).toEqual(['requests', 'playback', 'messages', 'automations']);
  // Jobs stand with the automations, and come with the server alone. The automations themselves don't.
  expect(seen('server')).toContain('automations');
  expect(sees('automations/streams', only('server'))).toBe(false);
  expect(sees('server/backup', only('people'))).toBe(false);
  expect(sees('people/person/1', only('people'))).toBe(true);
  expect(sees('nonsense', only('people'))).toBe(false);
  expect(partOf('people/person/1')).toBe('people');
});
test('nothing leads to a page of Backstage but the canvas', () => {
  const direct = (readdirSync('src/next', { recursive: true }) as string[]).filter((file) => /\.(svelte|ts)$/.test(file) && /goto\([`'"]\/backstage|href=["{`']+\/backstage/.test(readFileSync(`src/next/${file}`, 'utf8')));
  expect(direct).toEqual([]);
});
