import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import type { AdminArea, AdminLevel } from '../src/lib/auth/admin-areas';
import { addressOf, isCanvas, lineOf, lines, partOf, parts, sees, trailOf } from '../src/next/settings/backstage/parts';
import { server } from '../src/next/settings/list';

const only = (...open: AdminArea[]) => (area: AdminArea): AdminLevel => (open.includes(area) ? 'view' : 'hidden');

test('everything set for the server has a line in one of the six parts, and every line a part', () => {
  const addresses = server.flatMap((tab) => tab.groups.map((group) => (group.id === 'joining' ? 'people/joining' : `${tab.id}/${group.id}`)));
  expect(addresses.filter((address) => !lineOf(address))).toEqual([]);
  expect(new Set(lines.map(({ id }) => id)).size).toBe(lines.length);
  expect(lines.filter(({ part }) => !parts.some(({ id }) => id === part))).toEqual([]);
});
test('back leads through the part something stands in, and never through one page twice', () => {
  expect(trailOf('')).toEqual([]);
  expect(trailOf('now')).toEqual(['now']);
  expect(trailOf('activity')).toEqual(['now', 'activity']);
  expect(trailOf('server/backup')).toEqual(['upkeep', 'server/backup']);
  expect(trailOf('people/invites/1')).toEqual(['people', 'people/invites', 'people/invites/1']);
  expect(trailOf('people/person/1/picture')).toEqual(['people', 'people/person/1', 'people/person/1/picture']);
  expect(trailOf('services/webhook-1')).toEqual(['messages', 'services/webhook-1']);
  // What an automation is about is only known once they are here.
  expect(trailOf('automations/queue')).toEqual(['upkeep', 'automations/queue']);
  expect(trailOf('automations/queue', () => 'library')).toEqual(['library', 'automations/queue']);
});
test('the addresses in emails and notes keep leading somewhere', () => {
  for (const [path, address] of [['', ''], ['people', 'people'], ['services', 'library'], ['server', 'upkeep'], ['automations', 'automations'], ['activity', 'activity'], ['people/person/1', 'people/person/1'], ['services/jellyfin', 'services/jellyfin'], ['server/mail', 'server/mail'], ['nonsense/1', ''], ['nonsense', '']] as const) expect(addressOf(path.split('/'))).toBe(address);
});
test('only one automation is a page, everything else opens in the sidebar', () => {
  expect(isCanvas(['automations', 'queue'])).toBe(true);
  expect(isCanvas(['server', 'awards'])).toBe(true);
  for (const path of ['', 'automations', 'automations/waiting', 'people/everyone', 'server/backup']) expect(isCanvas(path.split('/'))).toBe(false);
});
test('an admin sees the parts with something in them that the owner left open', () => {
  const seen = (...open: AdminArea[]) => parts.filter(({ id }) => sees(id, only(...open))).map(({ id }) => id);
  expect(seen()).toEqual(['now']);
  expect(seen('people')).toEqual(['now', 'people']);
  expect(seen('services')).toEqual(['now', 'library', 'messages']);
  expect(sees('services/facts', only('services'))).toBe(false);
  expect(sees('services/facts', only('services', 'server'))).toBe(true);
  expect(seen('automations')).toEqual(['now', 'library', 'playing', 'messages', 'upkeep']);
  expect(sees('server/backup', only('people'))).toBe(false);
  expect(sees('people/person/1', only('people'))).toBe(true);
  expect(sees('nonsense', only('people'))).toBe(false);
  expect(partOf('people/person/1')).toBe('people');
});
test('nothing leads to a page of Backstage but the canvas', () => {
  const direct = (readdirSync('src/next', { recursive: true }) as string[]).filter((file) => /\.(svelte|ts)$/.test(file) && /goto\([`'"]\/backstage|href=["{`']+\/backstage/.test(readFileSync(`src/next/${file}`, 'utf8')));
  expect(direct).toEqual([]);
});
