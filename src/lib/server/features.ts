import * as v from 'valibot';
import { canViewAnalytics } from '#lib/analytics/access.js';
import { sql } from 'drizzle-orm';
import { getConfig, parseConfig, featureSubject, homeFeatureSubject, homeFeatureJoin, type CoastConfig, type FeatureSubject } from './config';
import { getSql, type Database } from './db';
import { AppError } from './security/errors';
import { accountPermissions, featureDefinitions, featureGranted, homePartFeatures, homePartsOf, homeProfileFeatures, resolveFeatures, type Feature, type FeatureChoices, type FeatureDecision, type FeatureValues, type HomePart, type HomeParts } from '#lib/features.js';

export const featureChoicesSchema = v.partial(v.strictObject(Object.fromEntries(featureDefinitions.map(([key]) => [key, v.boolean()])) as Record<keyof FeatureChoices, v.BooleanSchema<undefined>>));
const libraryOnlyFeatures = new Set<Feature>(['sharing','requests','api','personalisation','parties','planning','game','cardTasteScores','richToasts','homeProfiles','browseSidebar']);

type Denial = NonNullable<FeatureDecision['reason']> | 'membership' | 'library-only' | 'inactive' | 'household';
export type FeatureConfig = CoastConfig & { features: FeatureValues & { /** Whether they get the new interface: everyone with an account does, but one that is held to its libraries only as a profile of a home. */ newInterface: boolean }; featureDenials: Partial<Record<Feature, Denial>>; libraryOnly?:boolean; managedBitrate?:number; homeOwnerId?:string; homeRequestsGranted?:boolean; /** Only of a managed profile that has the new interface: what its home gives it there. */ homeParts?:HomeParts };
export function featureDenialMessage(reason?:Denial) {
  switch(reason) {
    case 'administrator': return 'A Coast admin has disabled this feature.';
    case 'experiment': return 'This experiment is disabled. A Coast admin can enable it.';
    case 'personal': return 'This feature is disabled. Turn it on in Settings → Features.';
    case 'social': return 'This feature is disabled while Social is off.';
    case 'personalisation': return 'This feature is disabled while Personalisation is off.';
    case 'playback': return 'This feature is disabled while Playback is off.';
    case 'membership': return 'Your Coast membership does not include this feature.';
    case 'library-only': return 'Library-only accounts cannot use this feature.';
    case 'inactive': return 'This feature requires an active Coast account.';
    case 'household': return 'This feature is outside the current household access.';
    default: return 'This feature is unavailable for your Coast account.';
  }
}
/** An explicit subject: never project one request actor's choices onto another owner or a shared job. */
export async function getFeatureConfig(userId: string | null, database?: ReturnType<typeof getSql>): Promise<FeatureConfig> {
  // Fresh command checks use one statement/snapshot, not two pool round trips.
  const [snapshot] = database ? await database<(FeatureSubject & { config: unknown; id: string | null })[]>`
    select (select value from system_settings where key = 'coast') as config,
      u.id, u.role, u.owner, u.settings->'features' as feature_choices,
      u.settings->'featurePermissions' as feature_permissions,
      (u.settings->'allowPlaybackSharing') is not distinct from 'true'::jsonb as playback_sharing,
      u.access_defaults,
      ${database.unsafe(homeFeatureSubject)},
      u.disabled or not coalesce(u.membership_expires_at > now(), true) as disabled
    from (select ${userId}::uuid as id) subject left join users u on u.id = subject.id
      ${database.unsafe(homeFeatureJoin)}` : [];
  const config = database ? parseConfig(snapshot.config) : await getConfig();
  const user = database ? (snapshot.id ? snapshot : undefined) : userId ? await featureSubject(userId) : undefined;
  const permissions = accountPermissions(config, {
    role: user?.role, owner: user?.owner, access: user?.access_defaults,
  }, user?.feature_permissions);
  const decisions = resolveFeatures(config, user?.feature_choices ?? {}, permissions,
    user?.role === 'admin' || user?.playback_sharing === true || !userId);
  const features = { newInterface: !!user && !user.disabled && !user.access_defaults?.libraryOnly } as FeatureConfig['features'];
  const featureDenials: Partial<Record<Feature, Denial>> = {};
  for (const [key] of featureDefinitions) {
    const {enabled,reason}=decisions[key];
    features[key]=enabled;
    if(reason)featureDenials[key]=reason;
  }
  function deny(key:Feature,reason:Denial) {
    if(features[key])featureDenials[key]=reason;
    features[key]=false;
  }
  if (userId && (!user || user.disabled)) for (const [key] of featureDefinitions) deny(key,'inactive');
  if (!user || !canViewAnalytics({ role: user.role, access: user.access_defaults })) deny('analyticsDashboard','administrator');
  for (const [key] of featureDefinitions) if (user?.access_defaults?.[key as keyof typeof user.access_defaults] === false && !(key==='requests' && user.home_owner_id)) deny(key,'membership');
  if (user?.access_defaults?.libraryOnly)
    for (const key of libraryOnlyFeatures) if (key!=='requests' || !user.home_owner_id) deny(key,'library-only');
  let homeRequestsGranted=false, homeParts:HomeParts|undefined;
  if (user?.home_owner_id) {
    const owner = await getFeatureConfig(user.home_owner_id,database);
    homeRequestsGranted=!!user.home_open && !user.disabled && owner.features.homeProfiles && owner.features.requests &&
      user.feature_permissions?.requests===true;
    for (const [key] of featureDefinitions) if (!user.home_open || !owner.features.homeProfiles || !owner.features[key]
      || key==='requests' && !homeRequestsGranted || !homeProfileFeatures.some(feature => feature === key)) deny(key,'household');
    // There a profile asks for titles, and the owner answers.
    features.newInterface = !!user.home_open && !user.disabled && owner.features.homeProfiles && owner.features.newInterface;
    if (features.newInterface) {
      const said=homePartsOf(user.home_parts);
      // Coast learns what a profile likes and says why something suits it only with its switch, and only where its owner has that too.
      if (said.taste) for (const key of ['personalisation','cardTasteScores'] as const) if (decisions[key].enabled && owner.features[key]) { features[key]=true; delete featureDenials[key]; }
      // Songs, books and comics likewise: with its switch, and as far as its owner has them.
      for (const part of ['music','reading'] as const) if (said[part]) for (const key of homePartFeatures[part]) if (decisions[key].enabled && owner.features[key]) { features[key]=true; delete featureDenials[key]; }
      homeParts={...said,friends:said.friends && owner.features.social,taste:features.personalisation,music:features.music,reading:features.book || features.comic};
    }
  }
  if (!features.social) {deny('presence','social');deny('parties','social');}
  if (!features.playback) deny('sharing','playback');
  if (!features.personalisation) deny('cardTasteScores','personalisation');
  return {...config, allowTranscoding:config.allowTranscoding && user?.home_transcoding !== false, features, featureDenials, libraryOnly:user?.access_defaults?.libraryOnly===true, managedBitrate:user?.managed_bitrate??undefined, homeOwnerId:user?.home_owner_id??undefined, homeRequestsGranted, homeParts, experimentalMusic:features.music, experimentalGaming:features.game,
    experimentalCardTasteScores:!!userId && features.cardTasteScores, experimentalRichToasts:!!userId && features.richToasts,
    experimentalBooks:features.book, experimentalComics:features.comic, experimentalParties:features.parties,
    experimentalPlanning:features.planning,
    allowPlaybackSharing:features.sharing, enableRequests:features.requests};
}
type SettingsAccount = {role: string; owner?: boolean; settings: import('./db/schema').UserSettings; access?: import('#lib/auth/invites.js').CoastAccess};

export function userFeatureGrant(config: CoastConfig, user: SettingsAccount, key: Feature, permissions = accountPermissions(config, user, user.settings.featurePermissions)) {
  if (key === 'analyticsDashboard' && !canViewAnalytics(user)) return false;
  if (user.access?.[key as keyof typeof user.access] === false || user.access?.libraryOnly && libraryOnlyFeatures.has(key)) return false;
  return featureGranted(config, key, permissions, user.role === 'admin' || user.settings.allowPlaybackSharing === true);
}

export function settingsFeaturePermissions(config: CoastConfig, user: SettingsAccount, homeRequests = false): FeatureChoices {
  const policy = accountPermissions(config, user, user.settings.featurePermissions);
  return Object.fromEntries(featureDefinitions.map(([key]) => [key, key === 'requests' && homeRequests || userFeatureGrant(config, user, key, policy)]));
}

/** Shared provider work is useful whenever at least one active account uses the medium. */
export async function sharedProviderFeatures(config: CoastConfig, database = getSql()) {
  const [row] = await database<{screen:boolean;game:boolean;comic:boolean;book:boolean;music:boolean;requests:boolean;personalisation:boolean}[]>`
    select coast_shared_feature_enabled('screen') as screen, coast_shared_feature_enabled('game') as game,
      coast_shared_feature_enabled('comic') as comic, coast_shared_feature_enabled('book') as book,
      coast_shared_feature_enabled('music') as music, coast_shared_feature_enabled('requests') as requests,
      coast_shared_feature_enabled('personalisation') as personalisation`;
  return {...config, features:{...config.features,screen:row.screen,personalisation:row.personalisation,music:row.music,book:row.book,comic:row.comic,game:row.game}, experimentalGaming:row.game, experimentalComics:row.comic,
    experimentalBooks:row.book, experimentalMusic:row.music, enableRequests:row.requests};
}

/** Acquire policy/subject before account or domain locks, without rejecting cleanup. */
export async function lockFeaturePolicyInTransaction(store: Pick<Database, 'execute'> | ReturnType<typeof getSql>, userId: string) {
  if ('execute' in store) await store.execute(sql`select coast_lock_feature_policy(${userId}::uuid)`);
  else await store`select coast_lock_feature_policy(${userId}::uuid)`;
}
export async function requireFeature(userId: string, feature: Feature, database?: ReturnType<typeof getSql>) {
  // Explicit command transactions fence policy before taking a fresh decision snapshot.
  if(database)await lockFeaturePolicyInTransaction(database,userId);
  const config = await getFeatureConfig(userId, database ?? getSql());
  if (!config.features[feature]) throw new AppError(403, featureDenialMessage(config.featureDenials[feature]), 'feature_disabled');
  return config;
}

/** What a managed profile does beyond its library takes the switch its home has for it. Nothing to ask of anyone else. */
export async function requireHomePart(userId: string, part: HomePart) {
  const {homeOwnerId,homeParts}=await getFeatureConfig(userId);
  if (homeOwnerId && !homeParts?.[part]) throw new AppError(403,featureDenialMessage('household'),'feature_disabled');
}
export async function requireFeatureInTransaction(store: Pick<Database, 'execute'>, userId: string, feature: Feature) {
  await lockFeaturePolicyInTransaction(store,userId);
  const [row] = await store.execute<{enabled:boolean}>(sql`select coast_feature_enabled(${userId}::uuid,${feature}) as enabled`);
  if (!row?.enabled) throw new AppError(403, featureDenialMessage(), 'feature_disabled');
}

export async function requireWorkFeature(store: Pick<Database, 'execute'>, userId: string, workId: string) {
  await lockFeaturePolicyInTransaction(store,userId);
  const [row] = await store.execute<{allowed:boolean}>(sql`select coast_category_enabled(${userId}::uuid,category) as allowed from works where id=${workId}::uuid`);
  if (!row) throw new AppError(404, 'This work was not found.', 'not_found');
  if (!row.allowed) throw new AppError(403, 'This medium is turned off.', 'feature_disabled');
}
