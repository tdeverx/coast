import * as v from 'valibot';
import { metadataSourceSchema } from '#lib/catalogue/metadata/resolve.js';
import { defaultAdminFeatures, featureRights, type GroupFeature } from '#lib/auth/rights.js';
import type { CoastAccess } from '#lib/auth/invites.js';
import { adminAreas, adminLevels, openAreas, type AdminArea, type AdminAreas } from '#lib/auth/admin-areas.js';
import { administratorFeatures, type FeatureChoices, type FeaturePermissions } from '#lib/features.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { diagnosticLevels } from '../diagnostics';
import { diagnosticStore } from './diagnostics';
import { getSql } from './db';
import type { Database } from './db';
import { sql } from 'drizzle-orm';

export const configSchema = v.object({
  featuredHeroIds:v.optional(v.pipe(v.array(v.pipe(v.string(),v.uuid())),v.maxLength(20)),[]),
  features: v.optional(v.partial(v.object(Object.fromEntries(administratorFeatures.map(key => [key, v.boolean()])) as Record<typeof administratorFeatures[number], v.BooleanSchema<undefined>>)), {}),
  developerMode: v.optional(v.boolean(),false),
  siteAccess: v.optional(v.picklist(['private','public-profiles','public-read-only']),'private'),
  experimentalMusic: v.optional(v.boolean(),false),
  experimentalGaming: v.optional(v.boolean(),false),
  experimentalBooks: v.optional(v.boolean(),false),
  experimentalComics: v.optional(v.boolean(),false),
  experimentalParties: v.optional(v.boolean(),false),
  experimentalPlanning: v.optional(v.boolean(),true),
  experimentalRichToasts: v.optional(v.boolean(),false),
  experimentalCardTasteScores: v.optional(v.boolean(),true),
  allowPlaybackSharing: v.optional(v.boolean(),false),
  allowVrchatHevc: v.optional(v.boolean(),false),
  vrchatViewerIdleMinutes: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(120)),30),
  registrationMode: v.picklist(['invite','open']),
  registrationProvider: v.picklist(['jellyfin','trakt','either','none']),
  diagnosticLevel: v.picklist(diagnosticLevels),
  diagnosticMaxSizeMiB: v.pipe(v.number(), v.integer(), v.minValue(4), v.maxValue(4096)),
  diagnosticMaxAgeDays: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(365)),
  sessionLifetimeDays: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(365)),
  allowArbitraryServers: v.boolean(),
  serverAllowlist: v.array(v.string()),
  allowedProviderPorts: v.array(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(65535))),
  playbackDelivery: v.picklist(['direct-and-relay', 'relay-only']),
  allowTranscoding: v.boolean(),
  maxBitrateMbps: v.pipe(v.number(), v.minValue(1), v.maxValue(1000)),
  cacheTmdbArtwork: v.boolean(),
  cacheServerArtwork: v.optional(v.boolean(),true),
  /** How much room Coast's own copies of artwork may take, from every source together. */
  artworkCopiesGiB: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10000)),10),
  /** Pages for whole worlds, with the orders of Watch Order. Coast asks nobody for them until this is on. */
  worlds: v.optional(v.boolean(), false),
  metadataSource: metadataSourceSchema,
  notificationLevel: v.picklist(['silent', 'normal', 'persistent']),
  allowNotificationSilencing: v.boolean(),
  subtitleDefault: v.picklist(['off', 'preferred', 'always']),
  subtitleLanguages: v.array(v.string()),
  enableTrakt: v.boolean(),
  enableRequests: v.boolean(),
  /** Everyone may have profiles in their home, unless their group or they themselves have another answer. */
  homeProfiles: v.optional(v.boolean(), false),
  /** What admins get to, set by the owner. Titles came later, so settings from before it leave them as open as they were. */
  adminAreas: v.optional(v.pipe(v.custom<Partial<AdminAreas>>(value => !!value && typeof value === 'object'), v.transform(value => ({titles:openAreas.titles,...value})),
    v.strictObject(Object.fromEntries(adminAreas.map(area => [area, v.picklist(adminLevels)])) as Record<AdminArea, v.PicklistSchema<typeof adminLevels, undefined>>)), openAreas),
  /** Omitted keys follow the normal account policy. Only a missing object gets the upgrade default. */
  adminFeatures: v.optional(v.partial(v.strictObject(Object.fromEntries(featureRights.map(({id}) =>
    [id, v.boolean()])) as Record<GroupFeature, v.BooleanSchema<undefined>>)), defaultAdminFeatures),
  /** Whether admins may make a member an admin as well. */
  adminsMakeAdmins: v.optional(v.boolean(), false),
  /** Who paused every automation. An admin's pause leaves the locked ones going. */
  automationsPaused: v.optional(v.picklist(['', 'owner', 'admin']), ''),
});
export type CoastConfig = v.InferOutput<typeof configSchema>;
export const defaultConfig: CoastConfig = {
  featuredHeroIds:[],
  features: {},
  developerMode:false,
  siteAccess:'private',
  experimentalMusic: false, experimentalGaming: false, experimentalParties: false,
  experimentalBooks: false, experimentalComics: false,
  experimentalPlanning:true,
  experimentalRichToasts:false,
  experimentalCardTasteScores:true,
  allowPlaybackSharing:false,
  allowVrchatHevc:false,
  vrchatViewerIdleMinutes:30,
  registrationMode: 'invite',
  registrationProvider: 'jellyfin',
  diagnosticLevel: 'info',
  diagnosticMaxSizeMiB: 256,
  diagnosticMaxAgeDays: 7,
  sessionLifetimeDays: 30,
  allowArbitraryServers: false,
  serverAllowlist: [],
  allowedProviderPorts: [80, 443, 8096, 8920, 5055],
  playbackDelivery: 'direct-and-relay',
  allowTranscoding: true,
  maxBitrateMbps: 120,
  cacheTmdbArtwork: true,
  cacheServerArtwork: true,
  artworkCopiesGiB: 10,
  worlds: false,
  metadataSource: 'local-preferred',
  notificationLevel: 'normal',
  allowNotificationSilencing: true,
  subtitleDefault: 'preferred',
  subtitleLanguages: ['en'],
  enableTrakt: true,
  enableRequests: true,
  homeProfiles: false,
  adminAreas: openAreas,
  adminFeatures: defaultAdminFeatures,
  adminsMakeAdmins: false,
  automationsPaused: '',
};

type ConfigDatabase = ReturnType<typeof getSql> | Pick<Database, 'execute'>;
export type FeatureSubject = {
  role: string;
  owner: boolean;
  feature_choices: FeatureChoices | null;
  feature_permissions: FeaturePermissions | null;
  playback_sharing: boolean;
  access_defaults: CoastAccess;
  disabled: boolean;
  managed_bitrate: number | null;
  home_owner_id: string | null;
  home_open: boolean | null;
  home_transcoding: boolean | null;
  home_parts: Partial<import('#lib/features.js').HomeParts> | null;
};

const requestConfig = new AsyncLocalStorage<{
  active: boolean;
  pending?: Promise<CoastConfig>;
  subjects?: Map<string, Promise<FeatureSubject | undefined>>;
}>();

/** Share only one HTTP request's policy snapshot, never authorization between requests. */
export function withRequestConfig<T>(work: () => T | Promise<T>): Promise<T> {
  const current = { active: true, pending: undefined as Promise<CoastConfig> | undefined };
  return requestConfig.run(current, async () => {
    try { return await work(); }
    finally {
      // Timers or detached jobs can inherit async context from request startup.
      // They must not retain its settings snapshot after the response completes.
      current.active = false;
      current.pending = undefined;
      requestConfig.getStore()?.subjects?.clear();
    }
  });
}

/** Background timers started during SSR reload must not inherit request policy. */
export function withoutRequestConfig<T>(work: () => T): T {
  return requestConfig.exit(work);
}

/** A committed settings change replaces this request's snapshot, not another request's. */
export function replaceRequestConfig(config: CoastConfig) {
  const current = requestConfig.getStore();
  if (current?.active) {current.pending = Promise.resolve(config);current.subjects?.clear();}
}

async function readConfig(database: ConfigDatabase): Promise<CoastConfig> {
  // Transactional callers must not acquire another pool connection while holding locks.
  const [row] = 'execute' in database
    ? await database.execute<{ value: Partial<CoastConfig> | null }>(sql`SELECT value FROM system_settings WHERE key = 'coast'`)
    : await database`SELECT value FROM system_settings WHERE key = 'coast'`;
  const config = parseConfig(row?.value);
  return config;
}

export function getConfig(database?: ConfigDatabase): Promise<CoastConfig> {
  // Explicit connections include transactions with their own uncommitted policy writes.
  if (database) return readConfig(database);
  const current = requestConfig.getStore();
  if (current?.active) return current.pending ??= readConfig(getSql());
  return readConfig(getSql());
}

export function applyDiagnosticConfig(config: CoastConfig) {
  diagnosticStore.level = config.diagnosticLevel;
  diagnosticStore.configure({maxSizeMiB: config.diagnosticMaxSizeMiB, maxAgeDays: config.diagnosticMaxAgeDays});
}

/** Refresh between requests and jobs so persisted changes also reach other processes. */
export async function refreshDiagnosticConfig() {
  try {
    applyDiagnosticConfig(await getConfig());
  } catch {
    /* Keep the last known logging configuration during outages. */
  }
}

// Same managed-member inputs feed request reads and transactional feature commands.
export const homeFeatureSubject = `
  home.owner_id as home_owner_id, (not home.admin_suspended and coast_managed_schedule_open(home.policy)) as home_open,
  (home.policy#>>'{jellyfin,EnableVideoPlaybackTranscoding}')::boolean as home_transcoding, home.policy->'parts' as home_parts,
  least(nullif((select active_defaults#>>'{jellyfin,RemoteClientBitrateLimit}' from onboarding_provisioning p where p.user_id=u.id),'0')::integer,
    nullif(home.policy#>>'{jellyfin,RemoteClientBitrateLimit}','0')::integer,
    (select ((settings->>'personalBitrateMbps')::numeric*1000000)::integer from users where id=home.owner_id)
  ) as managed_bitrate
`;
export const homeFeatureJoin = `left join home_profiles home on home.member_id=u.id and u.password_hash is null`;

/** Read-model snapshots are shared only inside this request; transactions bypass them. */
export function featureSubject(userId: string) {
  async function read() {
    const db = getSql();
    const [user] = await db<FeatureSubject[]>`
      select u.role, u.owner, u.settings->'features' as feature_choices,
        u.settings->'featurePermissions' as feature_permissions,
        (u.settings->'allowPlaybackSharing') is not distinct from 'true'::jsonb as playback_sharing,
        u.access_defaults, u.disabled or not coalesce(u.membership_expires_at > now(), true) as disabled,
        ${db.unsafe(homeFeatureSubject)}
      from users u ${db.unsafe(homeFeatureJoin)} where u.id = ${userId}`;
    return user as FeatureSubject | undefined;
  }
  const current = requestConfig.getStore();
  if (!current?.active) return read();
  current.subjects ??= new Map();
  const existing = current.subjects.get(userId);
  if (existing) return existing;
  const pending = read();
  if (current.subjects.size < 40) current.subjects.set(userId, pending);
  return pending;
}

export function invalidateFeatureSubject(userId: string) {
  requestConfig.getStore()?.subjects?.delete(userId);
}

export function parseConfig(value:unknown):CoastConfig {
  return v.parse(configSchema,{...defaultConfig,...(value&&typeof value==='object'?value:{})});
}
