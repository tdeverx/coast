// How each of the server's settings reads from what Coast keeps, and what it saves where. The names and the choices are in
// `../installation.ts`. Coast keeps some of them in another shape than they are shown in, and all of that is here, so the classic
// interface and this one read and save the same values.
import type { AnalyticsPolicy } from '#lib/analytics/policy.server.js';
import type { BackupPolicy, BackupStatus } from '#lib/backups/model.js';
import { metadataFamilies, sourcePreference, type MetadataFamily, type MetadataSource } from '#lib/catalogue/metadata/resolve.js';
import type { SystemSettings } from '#lib/settings/system.server.js';
import type { Choice, Setting, Value } from '../kinds';

/** What the settings are read from. Coast keeps it in three places. */
export type Config = { system: SystemSettings; analytics: Pick<AnalyticsPolicy, 'enabled' | 'retentionDays'>; backups: BackupStatus };
/** What to save, and in which of them. */
export type Saved = { [Place in keyof Config]: { to: Place; patch: Place extends 'backups' ? BackupPolicy : Partial<Config[Place]> } }[keyof Config];
/** Where each is read with a GET, and saved with this. */
export const kept = { system: { path: 'settings/system', method: 'POST' }, analytics: { path: 'analytics/policy', method: 'PATCH' }, backups: { path: 'admin/backups', method: 'PATCH' } } as const;

const listed = (text: string, by: RegExp | string) => text.split(by).map((one) => one.trim()).filter(Boolean);
const family = (key: string) => metadataFamilies.find((one) => key === `metadataSource.${one}`);

export function read(setting: Setting, { system, analytics, backups }: Config): Value {
  const [key] = setting.keeps, facts = family(key);
  if (facts) return [sourcePreference(system.metadataSource, facts)].flat().join();
  switch (key) {
    case 'allowedProviderPorts': case 'serverAllowlist': return system[key].join(', ');
    // Nobody is told nothing at all: the old way to say so counts as the shortest.
    case 'notificationLevel': return system.notificationLevel === 'persistent' ? 'persistent' : 'normal';
    case 'analytics.enabled': return analytics.enabled;
    case 'analytics.retentionDays': return analytics.retentionDays;
    case 'backups.keep': return backups.policy.keep;
  }
  return system[key as keyof SystemSettings] as Value;
}

export function write(setting: Setting, value: Value, { system, backups }: Config): Saved {
  const [key] = setting.keeps, facts = family(key);
  const inSystem = (patch: Record<string, unknown>): Saved => ({ to: 'system', patch: patch as Partial<SystemSettings> });
  // One choice for all three, or one for each: once one of them is chosen it is one for each.
  if (facts) { const now = system.metadataSource, each = typeof now === 'object' ? now : { details: now, artwork: now, release: now }; return inSystem({ metadataSource: { ...each, [facts]: orderOf(value as string) } satisfies MetadataSource }); }
  switch (key) {
    // What is no number is sent as it is, and Coast says no to it.
    case 'allowedProviderPorts': return inSystem({ [key]: listed(value as string, ',').map(Number) });
    case 'serverAllowlist': return inSystem({ [key]: listed(value as string, /[\n,]/) });
    case 'analytics.enabled': return { to: 'analytics', patch: { enabled: value as boolean } };
    case 'analytics.retentionDays': return { to: 'analytics', patch: { retentionDays: value as number } };
    // Coast takes how backups are made as a whole.
    case 'backups.keep': return { to: 'backups', patch: { ...backups.policy, keep: value as number } };
  }
  return inSystem({ [key]: value });
}
type Order = Extract<MetadataSource, object>[MetadataFamily];
const orderOf = (value: string) => (value.includes(',') ? value.split(',') : value) as Order;

/** What it is on a server where it was never set. */
export const start = (setting: Setting): Value => setting.start;
/** It can't be set on this server: backups are only made where Coast brings its own database. */
export const held = (setting: Setting, { backups }: Config) => setting.keeps[0] === 'backups.keep' && !backups.available;

/** The choices, with what was already chosen and is not on the list. */
export function options(setting: Setting, config: Config): Choice[] | undefined {
  if (!('options' in setting)) return;
  const more = [read(setting, config)].flat().map(String).filter((one) => one && !setting.options.some(({ value }) => value === one));
  const named = { jellyfin: 'Jellyfin', tmdb: 'TMDB', trakt: 'Trakt' } as Record<string, string>;
  return more.length ? [...setting.options, ...more.map((value) => ({ value, label: value.split(',').map((one) => named[one] ?? one).join(', ') }))] : undefined;
}

/** The way Coast takes a change in. */
export function merged(config: Config, { to, patch }: Saved): Config {
  return to === 'backups' ? { ...config, backups: { ...config.backups, policy: { ...config.backups.policy, ...patch } } } : { ...config, [to]: { ...config[to], ...patch } };
}
