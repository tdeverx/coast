import * as v from 'valibot';
import { firstPicture, packArtwork, primaryProfile, profileArtwork, type HomeAccessScope, type ManagedProfileAccess, type OwnProfile, type Profile, type ProfileLibrary } from '#lib/auth/home-profile.js';
import { getJellyfin } from '#lib/providers/jellyfin/connection.server.js';
import { accountSchema, hashToken, newSession, notePassword, publicUser, randomToken, opensFromHome, requireAdmin, requireChangeOf, requireNoSecondStep, requireUser, verifyPassword, type SessionUser, type Visitor } from './index';
import { getDb, getSql } from '../db';
import { enqueueInTransaction } from '#lib/sync/changes.server.js';
import { featureChoicesSchema, getFeatureConfig, requireFeature } from '../features';
import { decryptCredential, encryptCredential } from '../security/credentials';
import { homePartFeatures, homeParts, homePartsOf, homeProfileFeatures } from '#lib/features.js';
import { emptyInviteDefaults, memberPreferencesSchema, memberTimeZoneSchema, type InviteDefaults } from '#lib/auth/invites.js';
import { homeJellyfinConfigurationSchema, homeJellyfinInheritedFlags, homeJellyfinOptionalFlags, homeJellyfinPolicySchema, jellyfinSettingsSchema, syncPlayOptions, provisioningAccessWindows } from '#lib/auth/jellyfin-preset.js';
import { applyJellyfinPreset, provisionHouseholdJellyfin, provisioningKeyAuthority, validatePresetLibraries } from '#lib/providers/jellyfin/provisioning.server.js';
import { verifiedScreenLibraries } from '#lib/providers/jellyfin/access-proof.server.js';
import { jellyfinItemKey } from '#lib/providers/jellyfin/paging.js';
import { ProviderHttpError } from '../security/provider-fetch';
import { ProviderActionError } from '#lib/providers/contracts.js';
import { queueHouseholdLifecycle, queueHouseholdPolicy, stopHomeMemberSessions } from './account-management.server';
import { invalidateFeatureSubject } from '../config';
import { forgetGates } from './gate.server.js';
import { recordAccountEvent } from './invites.server';
import { askForMember, claimAccess, forgetAccess } from './people.server';
import { AppError } from '../security/errors';
import { avatarRequestLimit, chosenAvatar, pruneAvatars, saveChosenAvatar } from '#lib/core/profile/avatar-storage.server.js';
import { classifyFailure, logDiagnostic } from '../diagnostics';

export type HomeProfile = { id: string; name: string };
export type HomeSession = { sessionId: string; ownerId: string; profileId: string | null; choosing: boolean; ownerVerified: boolean };

const uuid = v.pipe(v.string(), v.uuid());
const pinSchema = v.pipe(v.string(), v.regex(/^\d{4}$/));
const libraryId = v.pipe(v.string(), v.regex(/^[a-f0-9-]{36}:[a-f0-9]{32}$/));
const homeAccessSchema = v.pipe(v.object({
  permissions:featureChoicesSchema,preferences:featureChoicesSchema,parts:v.optional(v.partial(v.object(v.entriesFromList(homeParts,v.boolean())))),defaults:memberPreferencesSchema,
  jellyfin:homeJellyfinPolicySchema,jellyfinConfiguration:v.optional(homeJellyfinConfigurationSchema),jellyfinTimeZone:memberTimeZoneSchema,
  expiresAt:v.nullable(v.pipe(v.string(),v.isoTimestamp())),suspended:v.boolean(),
}), v.check(value => !value.jellyfin.AccessSchedules?.length || !!value.jellyfinTimeZone,'Choose a time zone for access hours.'));

const profileIdentity = {
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Enter a profile name.'), v.maxLength(60, 'Use 60 characters or fewer.')),
  artwork: v.optional(v.nullable(v.pipe(v.string(), v.maxLength(avatarRequestLimit)))),
  locked: v.optional(v.boolean()),
  pin: v.optional(pinSchema),
  account: v.optional(v.object({
    displayName: v.pipe(v.string(), v.trim(), v.maxLength(60, 'Use 60 characters or fewer.')),
    nickname: v.pipe(v.string(), v.trim(), v.maxLength(60, 'Use 60 characters or fewer.')),
  })),
};
const ownProfileSchema = v.object({ id: uuid, ...profileIdentity });
const profileSchema = v.object({
  id: v.optional(v.union([uuid,v.literal(primaryProfile)])),
  ...profileIdentity,
  libraries: v.optional(v.pipe(v.array(libraryId), v.maxLength(100))),
  maximumRating: v.optional(v.picklist(['none','all','7','13','16'])),
  hideUnrated: v.optional(v.boolean()),
  access:v.optional(homeAccessSchema),
});
type ProfileRow = {
  id: string; name: string; artwork: string | null; locked: boolean;
  libraries: string[]; maximum_rating: number | null; hide_unrated: boolean;
  linked: boolean; linked_username: string | null; claim_pending: boolean;
  unavailable: boolean; jellyfin_status: string | null; access: ManagedProfileAccess | null; handover_until: Date | null;
};
const profileWait = 'Too many PIN attempts. Try again in 15 minutes.';
const profileMissing = 'Profile not found.';
const claimCode = v.pipe(v.string(),v.regex(/^[a-zA-Z0-9_-]{43}$/));
const invalidPin = 'Incorrect PIN. Try again.';
export const ownerStays = 'Whoever owns the server can have a home, but can’t be in someone else’s.';
export const adminPin = 'An admin needs a PIN to be in someone else’s home.';

export async function protectProfilePin(pin: string) {
  return encryptCredential(await Bun.password.hash(pin));
}

function checked<T extends v.GenericSchema>(schema: T, input: unknown): v.InferOutput<T> {
  const result = v.safeParse(schema, input);
  if (!result.success) throw new AppError(400, result.issues[0].message);
  return result.output;
}

export async function listHomeProfiles(actor: SessionUser | null): Promise<HomeProfile[]> {
  const owner = requireUser(actor);
  await requireFeature(owner.id, 'homeProfiles');
  return getSql()<HomeProfile[]>`
    SELECT p.id,coalesce(nullif(member.settings->>'homeNickname',''),nullif(member.settings#>>'{profile,displayName}',''),member.username) AS name
    FROM home_profiles p JOIN users member ON member.id=p.member_id WHERE p.owner_id=${owner.id} ORDER BY p.created_at,p.id
  `;
}

type Sql = ReturnType<typeof getSql>;

/** Apply a chosen image to the account that every profile and social surface reads. */
async function setAccountImage(tx: Sql, userId: string, chosen: ReturnType<typeof chosenAvatar>) {
  const [account] = await tx<{avatar:string|null}[]>`SELECT settings#>>'{profile,avatar}' AS avatar FROM users WHERE id=${userId} FOR UPDATE`;
  if (!account) throw new AppError(404,profileMissing);
  const avatar = await saveChosenAvatar(userId,chosen,account.avatar);
  await tx`UPDATE users SET settings=settings || jsonb_build_object('profile',
    coalesce(settings->'profile','{}'::jsonb) || ${{avatar}}::jsonb) WHERE id=${userId}`;
  return { userId, avatar:account.avatar };
}

async function pruneReplaced(previous: Awaited<ReturnType<typeof setAccountImage>> | undefined) {
  if (previous) await pruneAvatars(previous.userId,previous.avatar)
    .catch(cause => { void logDiagnostic('warn','application.failed',{operation:'settings',failure:classifyFailure(cause)}); });
}

/**
 * Names and PINs belong to the account, so they follow it between homes. A Coast account edits its display name and
 * an optional nickname for the picker. A managed profile only has the one name.
 */
async function saveIdentity(tx: Sql, userId: string, data: {name:string;locked?:boolean;account?:{displayName:string;nickname:string}}, newPinHash: string | null) {
  const [pin] = await tx`SELECT user_id FROM profile_pins WHERE user_id=${userId} FOR UPDATE`;
  if (data.locked && !newPinHash && !pin) throw new AppError(400,'Set a four-digit PIN.');
  const [user] = await tx`SELECT password_hash IS NOT NULL AS coast,role FROM users WHERE id=${userId} FOR UPDATE`;
  if (data.locked === false && pin && user?.role === 'admin') {
    const [home] = await tx`SELECT 1 FROM home_profiles WHERE member_id=${userId}`;
    if (home) throw new AppError(409,adminPin+' Leave the home first to turn it off.');
  }
  const displayName = user?.coast ? data.account?.displayName : data.name;
  if (displayName !== undefined) await tx`UPDATE users SET settings=settings || jsonb_build_object('profile',
    coalesce(settings->'profile','{}'::jsonb) || jsonb_build_object('displayName',${displayName}::text)) WHERE id=${userId}`;
  if (user?.coast && data.account)
    await tx`UPDATE users SET settings=settings || jsonb_build_object('homeNickname',${data.account.nickname}::text) WHERE id=${userId}`;
  if (data.locked === false) {
    await tx`DELETE FROM profile_pins WHERE user_id=${userId}`;
  } else if (newPinHash) await savePin(tx,userId,newPinHash);
}

export async function savePin(tx: Sql, userId: string, hash: string) {
  await tx`DELETE FROM notifications WHERE source_key=${'home-pin:'+userId}`;
  await tx`INSERT INTO profile_pins(user_id,pin_hash) VALUES(${userId},${hash})
    ON CONFLICT (user_id) DO UPDATE SET pin_hash=excluded.pin_hash,failures=0,retry_at=null`;
}

/** Serialize changes to who is in which home, so nobody can end up in two. */
export async function lockHomeMembership(tx: Sql) {
  await tx`SELECT pg_advisory_xact_lock(73001603)`;
}

/** For an admin who joins a home: the PIN is what stands between a shared screen and their account. */
export async function requirePin(db: Sql, userId: string) {
  const [pin] = await db`SELECT 1 FROM profile_pins WHERE user_id=${userId}`;
  if (!pin) throw new AppError(409,adminPin,'pin_required');
}

async function requireNoHome(db: Sql, userId: string) {
  const [home] = await db`SELECT owner_id=${userId} AS owns FROM home_profiles WHERE member_id=${userId} OR owner_id=${userId} LIMIT 1`;
  if (home) throw new AppError(409,home.owns
    ? 'This Coast account already has its own home.' : 'This Coast account is already in a home. Leave that one first.');
}

export async function homeProfilePicker(ownerId: string, manage=false, session?: HomeSession): Promise<Profile[]> {
  await requireFeature(ownerId, 'homeProfiles');
  const db = getSql();
  const [owner] = await db<{ name: string; avatar: string | null; locked: boolean; username: string; displayName: string; nickname: string }[]>`
    SELECT coalesce(nullif(settings->>'homeNickname',''),nullif(settings#>>'{profile,displayName}',''),username) AS name,settings#>>'{profile,avatar}' AS avatar,
      username,coalesce(settings#>>'{profile,displayName}','') AS "displayName",coalesce(settings->>'homeNickname','') AS nickname,
      EXISTS(SELECT 1 FROM profile_pins WHERE user_id=${ownerId}) AS locked
    FROM users WHERE id=${ownerId}
  `;
  const rows = await db<ProfileRow[]>`
    SELECT p.id,coalesce(nullif(member.settings->>'homeNickname',''),nullif(member.settings#>>'{profile,displayName}',''),member.username) AS name,
      member.settings#>>'{profile,avatar}' AS artwork,pin.user_id IS NOT NULL AS locked,p.libraries,p.maximum_rating,p.hide_unrated,
      member.password_hash IS NOT NULL AS linked,
      member.username AS linked_username,
      p.claim_expires_at > now() AS claim_pending,
      CASE WHEN ${manage} AND p.handover_until > now() THEN p.handover_until END AS handover_until,
      member.disabled OR p.admin_suspended OR NOT coalesce(member.membership_expires_at>now(),true) AS unavailable,
      CASE WHEN provision.lifecycle='apply-pending' THEN 'applying' ELSE provision.state END AS jellyfin_status,
      CASE WHEN ${manage} AND member.password_hash IS NULL THEN jsonb_build_object(
        'permissions',coalesce(member.settings->'featurePermissions','{}'::jsonb),'preferences',coalesce(member.settings->'features','{}'::jsonb),
        'defaults',jsonb_strip_nulls(jsonb_build_object('theme',member.settings->'theme','originalTitles',member.settings->'originalTitles',
          'notificationLevel',member.settings->'notificationLevel','subtitlesAlways',member.settings->'subtitlesAlways',
          'subtitlePrompt',member.settings->'subtitlePrompt','subtitleLanguages',member.settings->'subtitleLanguages')),
        'jellyfin',p.policy->'jellyfin','jellyfinConfiguration',coalesce(p.policy->'jellyfinConfiguration','{}'::jsonb),'jellyfinTimeZone',p.policy->'jellyfinTimeZone','parts',coalesce(p.policy->'parts','{}'::jsonb),'expiresAt',member.membership_expires_at,
        'suspended',member.disabled,'adminSuspended',p.admin_suspended) END AS access
    FROM home_profiles p JOIN users member ON member.id=p.member_id
    LEFT JOIN profile_pins pin ON pin.user_id=member.id
    LEFT JOIN onboarding_provisioning provision ON provision.user_id=member.id
    WHERE p.owner_id=${ownerId} AND (${manage} OR NOT member.disabled
      AND coalesce(member.membership_expires_at > now(),true))
    ORDER BY p.created_at,p.id
  `;
  // Everyone in the home can open the picker, so it carries no access settings.
  const profiles = rows.map((row): Profile => ({
    id: row.id, name: row.name, artwork: profileArtwork(row.artwork), locked: row.locked,
    libraries: manage ? row.libraries : [], maximumRating: !manage || row.maximum_rating === null ? 'none'
      : row.maximum_rating === 0 ? 'all' : String(row.maximum_rating) as Profile['maximumRating'],
    hideUnrated: manage && row.hide_unrated, unavailable:row.unavailable,
    jellyfinStatus:manage ? row.jellyfin_status ?? undefined : undefined,
    access:row.access ? {...row.access,jellyfinTimeZone:row.access.jellyfinTimeZone ?? undefined} : undefined,
    promotion: row.claim_pending ? 'pending' : undefined,
    handover: row.handover_until ? new Date(row.handover_until).toISOString() : undefined,
    linkedAccount: manage && row.linked && row.linked_username ? { username: row.linked_username } : undefined,
  }));
  profiles.unshift({
    id: primaryProfile, name: owner.name, artwork: profileArtwork(owner.avatar), locked: owner.locked, hasPassword: true, passwordRequired: !owner.locked && !session?.ownerVerified, libraries: [], maximumRating: 'none', hideUnrated: false,
    account: manage ? { username: owner.username, displayName: owner.displayName, nickname: owner.nickname } : undefined,
  });
  return profiles;
}

export async function listHomeLibraries(ownerId: string): Promise<ProfileLibrary[]> {
  const connections = await getSql()<{id: string; name: string}[]>`
    SELECT c.id,i.name FROM provider_connections c JOIN provider_instances i ON i.id=c.instance_id
    WHERE c.user_id=${ownerId} AND c.status='connected' AND c.credentials IS NOT NULL AND i.provider='jellyfin'
      AND i.enabled AND i.credentials IS NOT NULL AND i.settings ? 'managementKeyGeneration'
    ORDER BY i.name,c.id
  `;
  const results = await Promise.allSettled(connections.map(async connection => {
    const source = await getJellyfin(ownerId, connection.id);
    const authority = await provisioningKeyAuthority(source.instance.id);
    const managed = new Set((await authority.adapter.virtualFolders()).map(folder=>jellyfinItemKey(folder.ItemId)));
    const folders = await verifiedScreenLibraries(source);
    return folders.filter(folder => managed.has(folder.id)).map(folder => ({
      id: connection.id + ':' + folder.id, name: connections.length > 1 ? `${folder.name} · ${connection.name}` : folder.name,
      ownerHasAccess: true,
    }));
  }));
  const libraries = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  if (!libraries.length) for (const result of results) if (result.status==='rejected') {
    const cause:unknown=result.reason;
    if (cause instanceof ProviderHttpError) throw new AppError(cause.status===401||cause.status===403 ? 409 : 502,
      cause.status===401||cause.status===403
        ? 'Jellyfin rejected library verification. Reconnect your Jellyfin account and ask an administrator to review the server API key.'
        : 'Jellyfin library verification is unavailable. Try again once Jellyfin responds.');
    if (cause instanceof AppError || cause instanceof ProviderActionError) throw new AppError(409,cause.message);
    if (cause instanceof v.ValiError) throw new AppError(409,'Coast could not confirm Jellyfin’s library verification data. Ask an administrator to review this integration.');
    throw cause;
  }
  return libraries;
}

export async function homeAccessScope(ownerId:string, db=getSql()):Promise<HomeAccessScope> {
  const [owner] = await db<{expiry:Date|null; personal:number|null; shared:number|null}[]>`SELECT membership_expires_at AS expiry,
    (settings->>'personalBitrateMbps')::numeric AS personal,(settings->>'sharedBitrateMbps')::numeric AS shared FROM users WHERE id=${ownerId}`;
  const config = await getFeatureConfig(ownerId,db);
  return {features:config.features,expiresAt:owner?.expiry?.toISOString() ?? null,
    maxBitrateMbps:Math.min(config.maxBitrateMbps,owner?.personal ?? config.maxBitrateMbps),
    allowTranscoding:config.allowTranscoding,sharedBitrateMbps:owner?.shared ?? 20};
}

async function managedOwner(actor:SessionUser,adminOwner?:string) {
  if (!adminOwner) return actor;
  requireAdmin(actor, 'people');
  const [owner] = await getSql()`SELECT * FROM users WHERE id=${checked(uuid,adminOwner)} AND NOT disabled`;
  if (!owner) throw new AppError(404,'Household owner not found.');
  // A home belongs to the account of whoever looks after it, so it follows who may change that account.
  if (owner.id !== actor.id) await requireChangeOf(actor,owner);
  return publicUser(owner);
}

async function writeManagedAccess(db:ReturnType<typeof getSql>,memberId:string,profileId:string,ownerId:string,
  access:v.InferOutput<typeof homeAccessSchema>,asAdmin:boolean) {
  const scope = await homeAccessScope(ownerId,db);
  if (access.expiresAt && (Date.parse(access.expiresAt)<=Date.now() ||
    scope.expiresAt && Date.parse(access.expiresAt)>Date.parse(scope.expiresAt)))
    throw new AppError(400,'Choose a future expiry within the owner’s membership.');
  if (access.jellyfin.RemoteClientBitrateLimit && access.jellyfin.RemoteClientBitrateLimit>scope.maxBitrateMbps*1_000_000)
    throw new AppError(403,'The playback limit cannot exceed the owner’s.');
  if (access.jellyfin.EnableVideoPlaybackTranscoding && !scope.allowTranscoding)
    throw new AppError(403,'Transcoding is unavailable to the owner.');
  const [current] = await db`SELECT u.disabled,u.settings,p.admin_suspended,p.policy->'parts' AS parts FROM users u JOIN home_profiles p ON p.member_id=u.id
    WHERE u.id=${memberId} AND p.id=${profileId} AND u.password_hash IS NULL FOR UPDATE OF u,p`;
  if (!current) throw new AppError(404,profileMissing);
  const allowed = new Set<string>(homeProfileFeatures.filter(key=>scope.features[key]));
  for (const [field,patch] of [['featurePermissions',access.permissions],['features',access.preferences]] as const) {
    for (const [key,value] of Object.entries(patch)) if (value && !allowed.has(key) && current.settings[field]?.[key]!==true)
      throw new AppError(403,'A selected feature is unavailable to the owner.');
  }
  const managedKeys = [...new Set([...Object.keys(access.permissions),...Object.keys(access.preferences)])];
  const permissions = {...current.settings.featurePermissions,...access.permissions};
  const preferences = {...current.settings.features,...access.preferences};
  for (const key of managedKeys as (keyof typeof permissions)[]) if (permissions[key]===false) preferences[key]=false;
  // Music and Reading go by their switch alone: what stands beside it about each kind follows it.
  const parts = access.parts ?? current.parts ?? undefined, has = homePartsOf(parts), had = homePartsOf(current.parts);
  for (const part of ['music','reading'] as const) {
    const keys = homePartFeatures[part].filter(key => key !== 'reader');
    if (has[part] && !had[part] && !keys.some(key => scope.features[key])) throw new AppError(403,'A selected feature is unavailable to the owner.');
    for (const key of keys) { permissions[key] = has[part]; delete preferences[key]; }
  }
  const suspended = access.suspended || current.admin_suspended && !asAdmin;
  await db`UPDATE home_profiles SET policy=${{jellyfin:access.jellyfin,jellyfinConfiguration:access.jellyfinConfiguration,jellyfinTimeZone:access.jellyfinTimeZone,
      parts}}::jsonb,
    admin_suspended=CASE WHEN ${asAdmin} THEN ${access.suspended} ELSE admin_suspended END WHERE id=${profileId}`;
  const preferenceKeys=Object.keys(memberPreferencesSchema.entries);
  await db`UPDATE users SET settings=(settings-${db.array(preferenceKeys,'TEXT')}::text[]) ||
    ${{...access.defaults,featurePermissions:permissions,features:preferences}}::jsonb,
    disabled=${suspended},membership_expires_at=${access.expiresAt}::timestamptz,
    membership_expired_at=CASE WHEN membership_expires_at IS DISTINCT FROM ${access.expiresAt}::timestamptz
      THEN null ELSE membership_expired_at END WHERE id=${memberId}`;
  if(suspended) await db`DELETE FROM sessions WHERE home_profile_id=${profileId}`;
}

export async function saveHomeProfile(actor: SessionUser | null, input: unknown,adminOwner?:string) {
  const editor = requireUser(actor);
  const owner = await managedOwner(editor,adminOwner);
  await requireFeature(owner.id, 'homeProfiles');
  const data = checked(profileSchema,input);
  const primary = data.id === primaryProfile;
  if (adminOwner && (!data.id || primary || data.pin !== undefined)) throw new AppError(403,'Choose a managed profile to edit.');
  const libraries = data.libraries?.length ? [...new Set(data.libraries)] : [];
  const [saved] = !primary && data.id && libraries.length ? await getSql()<{libraries:string[]}[]>`
    SELECT libraries FROM home_profiles WHERE owner_id=${owner.id} AND id=${data.id}` : [];
  const needsLibraryProof = !primary && libraries.some(id => !saved?.libraries.includes(id));
  const allowed = new Set(needsLibraryProof ? (await listHomeLibraries(owner.id)).map(library => library.id) : []);
  const hash = data.pin && data.locked !== false ? await protectProfilePin(data.pin) : null;
  const rating = data.maximumRating === 'none' || !data.maximumRating ? null : data.maximumRating === 'all' ? 0 : Number(data.maximumRating);
  const image = data.artwork === undefined ? undefined : chosenAvatar(data.artwork);
  let replaced: Awaited<ReturnType<typeof setAccountImage>> | undefined;
  const result = await getSql().begin(async (tx): Promise<HomeProfile> => {
    if (!data.id) await lockHomeMembership(tx);
    await requireFeature(owner.id,'homeProfiles',tx);
    if (primary) {
      await saveIdentity(tx,owner.id,data,hash);
      if (image !== undefined) replaced = await setAccountImage(tx,owner.id,image);
      return {id:primaryProfile,name:data.name};
    }
    const [existing] = data.id ? await tx`SELECT p.* FROM home_profiles p JOIN users member ON member.id=p.member_id
      WHERE p.id=${data.id} AND p.owner_id=${owner.id} AND member.password_hash IS NULL FOR UPDATE OF p` : [];
    if (data.id && !existing) throw new AppError(404,profileMissing);
    if (libraries.some(id => !existing?.libraries.includes(id) && !allowed.has(id)))
      throw new AppError(403,'A selected library is no longer available.');
    if (existing?.claim_hash && new Date(existing.claim_expires_at) > new Date())
      throw new AppError(409,'Finish or cancel promotion before editing this profile.');
    let memberId: string = existing?.member_id, profileId: string = existing?.id;
    if (existing) await tx`UPDATE home_profiles SET
        libraries=coalesce(${{libraries:data.libraries === undefined ? undefined : libraries}}::jsonb->'libraries',libraries),
        maximum_rating=case when ${data.maximumRating === undefined} then maximum_rating else ${rating} end,
        hide_unrated=coalesce(${data.hideUnrated ?? null},hide_unrated)
      WHERE id=${profileId}`;
    else {
      const [elsewhere] = await tx`SELECT 1 FROM home_profiles WHERE member_id=${owner.id}`;
      if (elsewhere) throw new AppError(409,'Leave the home you’re in before adding profiles to your own.');
      memberId = crypto.randomUUID();
      await tx`INSERT INTO users (id,username,settings,access_defaults) VALUES (${memberId},${'home-' + memberId},
        ${{featurePermissions:{music:false,book:false,comic:false,game:false,social:false},profile:{avatar:firstPicture()}}}::jsonb,
        '{"libraryOnly":true,"social":false,"sharing":false,"requests":false,"parties":false}'::jsonb)`;
      const [created] = await tx`INSERT INTO home_profiles (owner_id,member_id,libraries,maximum_rating,hide_unrated)
        VALUES (${owner.id},${memberId},(${{libraries}}::jsonb->'libraries'),${rating},${data.hideUnrated ?? false}) RETURNING id`;
      profileId = created.id;
    }
    // An administrator editing someone else's home never changes a PIN.
    await saveIdentity(tx,memberId,adminOwner ? {name:data.name} : data,hash);
    if (image !== undefined) replaced = await setAccountImage(tx,memberId,image);
    if (data.access) await writeManagedAccess(tx,memberId,profileId,owner.id,data.access,!!adminOwner);
    return {id:profileId,name:data.name};
  });
  await pruneReplaced(replaced);
  return result;
}

/** With Music or Reading on, a profile has every library of those its owner has on the server. A mixed one could hold more, so it stays out. */
async function givenLibraries(source:Awaited<ReturnType<typeof getJellyfin>>,manager:Awaited<ReturnType<typeof provisioningKeyAuthority>>['adapter'],
  parts:ManagedProfileAccess['parts'],features:Awaited<ReturnType<typeof homeAccessScope>>['features']) {
  const has = homePartsOf(parts), kinds = new Set([
    ...(has.music && features.newInterface && features.music ? ['music'] : []),...(has.reading && features.newInterface && (features.book || features.comic) ? ['books'] : []),
  ]);
  if (!kinds.size) return [];
  const [folders,theirs] = await Promise.all([manager.virtualFolders(),source.adapter.visibleViews(source.connection.externalUserId!)]);
  const seen = new Set(theirs.filter(({type})=>kinds.has(type)).map(({id})=>id));
  return folders.flatMap(folder=>{const id=jellyfinItemKey(folder.ItemId);return kinds.has(folder.CollectionType?.toLowerCase() ?? '') && seen.has(id) ? [id] : [];});
}

/** What a managed profile may do in Jellyfin right now, within what its owner may do there. */
async function householdAccess(ownerId:string,profileId:string) {
  const db = getSql();
  const [profile] = await db<{member_id:string;libraries:string[];policy:Pick<ManagedProfileAccess,'jellyfin'|'jellyfinTimeZone'|'jellyfinConfiguration'|'parts'>;
    state:string|null;authority_instance_id:string|null;disabled:boolean;hide_unrated:boolean}[]>`
    SELECT h.member_id,h.libraries,h.policy,p.state,p.authority_instance_id,u.disabled,h.hide_unrated
    FROM home_profiles h JOIN users u ON u.id=h.member_id AND u.password_hash IS NULL
    LEFT JOIN onboarding_provisioning p ON p.user_id=u.id
    WHERE h.id=${profileId} AND h.owner_id=${ownerId}`;
  if (!profile) throw new AppError(404,profileMissing);
  if (profile.disabled) throw new AppError(409,'Restore the profile before setting up Jellyfin.');
  const allowed = new Set((await listHomeLibraries(ownerId)).map(library=>library.id));
  if (profile.libraries.some(library=>!allowed.has(library)))
    throw new AppError(409,'A selected library is no longer verified. Refresh the shared Jellyfin library, then review this profile’s libraries.');
  const grants = profile.libraries.map(library=>library.split(':'));
  const [connectionId] = grants[0] ?? [];
  if (!connectionId || grants.some(([id])=>id!==connectionId))
    throw new AppError(400,'Choose verified libraries from one Jellyfin server.');
  const source = await getJellyfin(ownerId,connectionId);
  const authority = await provisioningKeyAuthority(source.instance.id);
  if (profile.authority_instance_id && profile.authority_instance_id!==source.instance.id)
    throw new AppError(409,'Choose libraries on the profile’s existing Jellyfin server.');
  const proof = await source.adapter.accessIdentity(source.connection.externalUserId!);
  if (proof.ServerId!==source.instance.serverIdentity || proof.Policy.IsDisabled!==false)
    throw new AppError(403,'The owner’s Jellyfin account is unavailable.');
  const parent = proof.Policy;
  const desired = profile.policy.jellyfin;
  const configuration = profile.policy.jellyfinConfiguration;
  const scope = await homeAccessScope(ownerId);
  const folderIds = new Set(grants.map(([,id])=>id));
  for (const key of ['GroupedFolders','OrderedViews','LatestItemsExcludes','MyMediaExcludes'] as const)
    if (configuration?.[key]?.some(id=>!folderIds.has(id.replaceAll('-','').toLowerCase())))
      throw new AppError(403,'Jellyfin display preferences can only reference libraries granted to this profile.');
  const given = await givenLibraries(source,authority.adapter,profile.policy.parts,scope.features);
  const scopedFlags = {
    ...Object.fromEntries(Object.keys(homeJellyfinInheritedFlags).map(key=>[
      key,parent[key]===true && desired[key as keyof typeof homeJellyfinInheritedFlags]!==false,
    ])),
    ...Object.fromEntries(Object.keys(homeJellyfinOptionalFlags).map(key=>[
      key,parent[key]===true && desired[key as keyof typeof homeJellyfinOptionalFlags]===true,
    ])),
  };
  const boundedIds = (all:'EnableAllDevices'|'EnableAllChannels',key:'EnabledDevices'|'EnabledChannels') => {
    const requested = desired[key] ?? [];
    const inherited = Array.isArray(parent[key]) ? parent[key].filter((id):id is string=>typeof id==='string') : [];
    if (desired[all]!==false) return parent[all]===true ? [] : inherited;
    if (parent[all]!==true) return inherited.filter(id=>requested.includes(id));
    return requested;
  };
  const boundedNumber = (key:'LoginAttemptsBeforeLockout'|'MaxActiveSessions',unlimited:number) => {
    const owner = typeof parent[key]==='number' && parent[key]>0 ? parent[key] : Infinity;
    const value = Math.min(owner, (desired[key] ?? 0)>0 ? desired[key]! : Infinity);
    return Number.isFinite(value) ? value : unlimited;
  };
  function parentalLimit(key:'MaxParentalRating'|'MaxParentalSubRating') {
    const ownerLimit = typeof parent[key]==='number' ? parent[key] : Infinity;
    const limit = Math.min(ownerLimit,desired[key] ?? Infinity);
    return Number.isFinite(limit) ? limit : null;
  }
  const parentTags = (key:string) => Array.isArray(parent[key]) ? parent[key].filter((item):item is string=>typeof item==='string') : [];
  const parentSync = syncPlayOptions.findIndex(value=>value===parent.SyncPlayAccess);
  const sync = syncPlayOptions[Math.max(0,Math.min(parentSync,syncPlayOptions.indexOf(desired.SyncPlayAccess ?? 'None')))];
  const ownerAllowed = parentTags('AllowedTags'), ownerBlocked = parentTags('BlockedTags');
  const requested = desired.AllowedTags ?? [];
  const tags = ownerAllowed.length && requested.length
    ? ownerAllowed.filter(tag=>requested.some(value=>value.toLowerCase()===tag.toLowerCase()))
    : ownerAllowed.length ? ownerAllowed : requested;
  if (ownerAllowed.length && requested.length && !tags.length)
    throw new AppError(403,'The profile and owner have no allowed tags in common.');
  const capRate = Math.min(scope.maxBitrateMbps*1_000_000,desired.RemoteClientBitrateLimit || Infinity,
    typeof parent.RemoteClientBitrateLimit==='number' && parent.RemoteClientBitrateLimit>0 ? parent.RemoteClientBitrateLimit : Infinity);
  const ownerSchedule = checked(jellyfinSettingsSchema.entries.AccessSchedules,provisioningAccessWindows(parent.AccessSchedules)) ?? [];
  // Jellyfin accepts a union of windows. Preserve the parent's server-side window and intersect in Coast.
  const defaults:InviteDefaults = {...emptyInviteDefaults,account:'managed',folders:[...new Set([...grants.map(([,folder])=>folder),...given])],
    access:{libraryOnly:true},jellyfinTimeZone:profile.policy.jellyfinTimeZone,jellyfinConfiguration:configuration,
    jellyfin:{...desired,...scopedFlags,AllowedTags:tags,BlockedTags:[...new Set([...ownerBlocked,...desired.BlockedTags??[]])],
      EnableAllFolders:false,EnableMediaPlayback:scope.features.playback && parent.EnableMediaPlayback!==false,
      EnableVideoPlaybackTranscoding:scope.allowTranscoding && parent.EnableVideoPlaybackTranscoding===true
        && desired.EnableVideoPlaybackTranscoding!==false,
      IsHidden:desired.IsHidden!==false || parent.IsHidden!==false,
      ForceRemoteSourceTranscoding:parent.ForceRemoteSourceTranscoding===true || desired.ForceRemoteSourceTranscoding===true,
      EnableLiveTvManagement:scopedFlags.EnableLiveTvAccess===true && scopedFlags.EnableLiveTvManagement===true,
      EnableAllDevices:parent.EnableAllDevices===true && desired.EnableAllDevices!==false,
      EnabledDevices:boundedIds('EnableAllDevices','EnabledDevices'),
      EnableAllChannels:scopedFlags.EnableLiveTvAccess===true && parent.EnableAllChannels===true && desired.EnableAllChannels!==false,
      EnabledChannels:boundedIds('EnableAllChannels','EnabledChannels'),
      BlockedChannels:[...new Set([...parentTags('BlockedChannels'),...desired.BlockedChannels??[]])],
      LoginAttemptsBeforeLockout:boundedNumber('LoginAttemptsBeforeLockout',-1),
      MaxActiveSessions:boundedNumber('MaxActiveSessions',0),SyncPlayAccess:sync,
      RemoteClientBitrateLimit:Math.floor(capRate),
      MaxParentalRating:parentalLimit('MaxParentalRating'),
      MaxParentalSubRating:parentalLimit('MaxParentalSubRating'),
      AccessSchedules:ownerSchedule.length ? ownerSchedule : desired.AccessSchedules,
      BlockUnratedItems:[...new Set([...parentTags('BlockUnratedItems'),...desired.BlockUnratedItems??[],...(profile.hide_unrated ? ['Movie','Series'] : [])])] as InviteDefaults['jellyfin']['BlockUnratedItems'],
    },
  };
  return {profile,source,authority,connectionId,defaults};
}

export async function syncManagedHomeProfile(editor:SessionUser,id:unknown,adminOwner?:string) {
  const owner = await managedOwner(editor,adminOwner);
  await requireFeature(owner.id,'homeProfiles');
  const profileId = checked(uuid,id);
  const {profile,source,authority,connectionId,defaults} = await householdAccess(owner.id,profileId);
  if (profile.state==='complete') {
    await queueHouseholdPolicy(editor,owner.id,profileId,defaults);
    return;
  }
  const generation = authority.generation;
  await getSql().begin(async tx=>{
    await requireFeature(owner.id,'homeProfiles',tx);
    // Match the census fence: instance before connection, without relying on a
    // joined query's row-lock order while a scan holds the instance exclusively.
    const [instance] = await tx`SELECT id FROM provider_instances WHERE id=${source.instance.id}
      AND enabled AND credentials IS NOT NULL AND server_identity=${source.instance.serverIdentity}
      AND settings->>'managementKeyGeneration'=${generation} FOR SHARE`;
    const [credential] = instance ? await tx`SELECT id FROM provider_connections WHERE id=${connectionId}
      AND instance_id=${source.instance.id} AND user_id=${owner.id} AND account_generation=${source.connection.accountGeneration}
      AND status='connected' AND credentials IS NOT NULL FOR SHARE` : [];
    if (!instance || !credential) throw new AppError(409,'The Jellyfin owner connection or management credential changed. Try again.');
    const [current] = await tx`SELECT h.id FROM home_profiles h JOIN users m ON m.id=h.member_id
      WHERE h.id=${profileId} AND h.owner_id=${owner.id} AND m.id=${profile.member_id} AND NOT m.disabled AND m.password_hash IS NULL
      AND h.libraries=(${{grants:profile.libraries}}::jsonb->'grants') AND h.policy=${profile.policy}::jsonb FOR UPDATE OF h`;
    if (!current) throw new AppError(409,'The profile settings changed. Try again.');
    const result = await tx`INSERT INTO onboarding_provisioning(user_id,authority_instance_id,account_generation,folders,active_defaults)
      VALUES(${profile.member_id},${source.instance.id},${generation},(${{folders:defaults.folders}}::jsonb->'folders'),${defaults}::jsonb)
      ON CONFLICT(user_id) DO UPDATE SET folders=excluded.folders,active_defaults=excluded.active_defaults,
        account_generation=excluded.account_generation,updated_at=now()
      WHERE onboarding_provisioning.state IN ('pending','configuring') AND onboarding_provisioning.authority_instance_id=excluded.authority_instance_id
      RETURNING user_id`;
    if (!result.length) throw new AppError(409,'Jellyfin setup already needs review or is in progress.');
  });
  await provisionHouseholdJellyfin(profile.member_id);
}

export async function changeManagedHomeSuspension(editor:SessionUser,id:string,suspended:boolean,adminOwner?:string) {
  const owner=await managedOwner(editor,adminOwner);
  await requireFeature(owner.id,'homeProfiles');
  return queueHouseholdLifecycle(editor,owner.id,id,suspended);
}

export async function revokeManagedHomeSessions(editor:SessionUser,id:unknown,adminOwner?:string) {
  const owner=await managedOwner(editor,adminOwner);
  await requireFeature(owner.id,'homeProfiles');
  return stopHomeMemberSessions(editor,owner.id,checked(uuid,id));
}

/** `fresh`: right after signing in, so the owner has shown who they are and their own PIN has nothing to add. */
export async function beginHomePicker(ownerId: string, token: string, fresh = false) {
  const hash = await hashToken(token);
  return getSql().begin(async tx => {
    await requireFeature(ownerId,'homeProfiles',tx);
    const [session] = await tx`
      UPDATE sessions SET home_picker=true,home_profile_id=null,home_link_hash=null,home_fresh=${fresh},previous_token_hash=null,previous_valid_until=null
      WHERE user_id=${ownerId} AND token_hash=${hash} AND expires_at>now() RETURNING id
    `;
    if (!session) throw new AppError(401,'Sign in again to choose a profile.');
  });
}

export async function chooseHomeProfile(context: HomeSession, currentToken: string, id: unknown, digits: unknown, password?: string, visitor?: Visitor) {
  const requested = checked(v.union([uuid,v.literal(primaryProfile)]),id);
  const pin = digits == null ? null : checked(pinSchema,digits);
  const token = randomToken(), tokenHash = await hashToken(token), currentHash = await hashToken(currentToken);
  let ownerPassword = false;
  if (password) {
    if (requested !== primaryProfile) throw new AppError(400,'Only the owner profile opens with a password.');
    const [owner] = await getSql()`SELECT username FROM users WHERE id=${context.ownerId}`;
    if (!owner) throw new AppError(404,profileMissing);
    ownerPassword = (await verifyPassword({username:owner.username,password},`home:${context.ownerId}`,visitor)).id === context.ownerId;
  }
  if (requested !== primaryProfile) {
    const [admin] = await getSql()`SELECT m.id,EXISTS(SELECT 1 FROM profile_pins WHERE user_id=m.id) AS locked FROM home_profiles p JOIN users m ON m.id=p.member_id AND m.role='admin'
      WHERE p.id=${requested} AND p.owner_id=${context.ownerId}`;
    if (admin && !admin.locked) throw new AppError(409,'They are an admin now, so they need a PIN first. They set one signed in to their own account.');
    if (admin) await requireNoSecondStep(admin.id);
  }
  const result = await getSql().begin(async tx => {
    await requireFeature(context.ownerId,'homeProfiles',tx);
    const [session] = await tx`SELECT id,expires_at,home_owner_verified,home_picker AND home_fresh AS fresh,proved_at IS NOT NULL AS proved FROM sessions WHERE id=${context.sessionId}
      AND user_id=${context.ownerId} AND token_hash=${currentHash} AND expires_at>now() FOR UPDATE`;
    if (!session) return { error: new AppError(401,'Sign in again to choose a profile.') };
    const [selected] = requested === primaryProfile ? [{id:null,member_id:context.ownerId}]
      : await tx`SELECT p.id,p.member_id FROM home_profiles p JOIN users m ON m.id=p.member_id AND ${opensFromHome(tx,'m')} AND NOT m.disabled
          AND coalesce(m.membership_expires_at>now(),true) WHERE p.id=${requested} AND p.owner_id=${context.ownerId}
          AND (m.password_hash IS NOT NULL OR NOT p.admin_suspended AND coast_managed_schedule_open(p.policy))
          FOR UPDATE OF p`;
    if (!selected) return { error:new AppError(404,profileMissing) };
    const userId: string = selected.member_id;
    const [saved] = await tx`SELECT pin_hash,failures,retry_at FROM profile_pins WHERE user_id=${userId} FOR UPDATE`;
    // Other profiles without a PIN open freely. The owner's also manages the home, so it needs the password.
    if (requested === primaryProfile && !saved && !ownerPassword && !session.home_owner_verified)
      return { error:new AppError(403,'Enter the account password to open the owner profile.') };
    if (saved && !ownerPassword && !(requested === primaryProfile && session.fresh)) {
      const locked = saved.retry_at && new Date(saved.retry_at) > new Date();
      if (locked) return { error:new AppError(429,profileWait) };
      if (!pin) return { error:new AppError(403,'Enter the profile PIN.') };
      if (!await Bun.password.verify(pin,await decryptCredential(saved.pin_hash))) {
        const failures = saved.retry_at ? 1 : saved.failures + 1;
        await tx`UPDATE profile_pins SET failures=${failures},
          retry_at=case when ${failures}>=5 then now()+interval '15 minutes' else null end WHERE user_id=${userId}`;
        return { error:new AppError(failures>=5 ? 429 : 403,failures>=5 ? profileWait : invalidPin) };
      }
    }
    if (saved) await tx`UPDATE profile_pins SET failures=0,retry_at=null WHERE user_id=${userId} AND failures>0`;
    const target = selected.id;
    // Only the password, or having just signed in, shows who someone is. A PIN opens the profile, and nothing that asks for more.
    const shown = requested === primaryProfile && (ownerPassword || !!session.fresh && session.proved);
    await tx`UPDATE sessions SET home_picker=false,home_profile_id=${target},token_hash=${tokenHash},home_link_hash=null,home_fresh=false,
      home_owner_verified=${target === null},admin_locked=${!shown},proved_at=CASE WHEN ${shown} THEN proved_at END,
      previous_token_hash=null,previous_valid_until=null,last_seen_at=now() WHERE id=${session.id}`;
    return { token, expiresAt:new Date(session.expires_at), managed: !!target };
  });
  if (result.error) throw result.error;
  return result;
}

export async function verifyHomeMember(owner: SessionUser, sessionId: string, input: unknown, clientKey: string) {
  await requireFeature(owner.id,'homeProfiles');
  const member = await verifyPassword(input,clientKey);
  // Whoever is in a home opens from its picker, so linking must not be a way around the second step.
  await requireNoSecondStep(member.id);
  if (member.owner) throw new AppError(409,ownerStays);
  if (member.id === owner.id || member.access?.libraryOnly)
    throw new AppError(400,'Choose a different Coast member account.');
  await requireNoHome(getSql(),member.id);
  const [pin] = await getSql()`SELECT 1 FROM profile_pins WHERE user_id=${member.id}`;
  const name = member.settings.homeNickname || member.settings.profile?.displayName || member.username;
  const proof = await encryptCredential(JSON.stringify({ kind:'home-link', sessionId, memberId:member.id, expiresAt:Date.now()+300_000 }));
  await getSql()`UPDATE sessions SET home_link_hash=${await hashToken(proof)}
    WHERE id=${sessionId} AND user_id=${owner.id} AND NOT home_picker AND home_profile_id IS NULL`;
  return { name, username:member.username, artwork:profileArtwork(member.settings.profile?.avatar), locked:!!pin, mustLock:member.role === 'admin', proof };
}

export async function linkHomeMember(owner: SessionUser, sessionId: string, input: unknown) {
  await requireFeature(owner.id,'homeProfiles');
  const {proof,pin} = checked(v.object({proof:v.pipe(v.string(),v.maxLength(2048)),pin:v.optional(pinSchema)}),input);
  const hash = pin ? await protectProfilePin(pin) : null;
  const proofHash = await hashToken(proof);
  const capability = await decryptCredential(proof).then(plain => JSON.parse(plain)).catch(() => null);
  if (capability?.kind !== 'home-link' || capability.sessionId !== sessionId || capability.expiresAt < Date.now()
    || capability.memberId === owner.id) throw new AppError(403,'Sign in to the member account again.');
  return getSql().begin(async tx => {
    await lockHomeMembership(tx);
    await requireFeature(owner.id,'homeProfiles',tx);
    const [consumed] = await tx`UPDATE sessions SET home_link_hash=null WHERE id=${sessionId}
      AND user_id=${owner.id} AND NOT home_picker AND home_profile_id IS NULL AND home_link_hash=${proofHash}
      AND expires_at>now() RETURNING id`;
    if (!consumed) throw new AppError(403,'Sign in to the member account again.');
    const [member] = await tx`SELECT id,role FROM users WHERE id=${capability.memberId} AND NOT owner
      AND NOT disabled AND coalesce(membership_expires_at>now(),true) AND password_hash IS NOT NULL
      AND access_defaults->>'libraryOnly' IS DISTINCT FROM 'true' FOR SHARE`;
    if (!member) throw new AppError(403,'The member account is unavailable.');
    await requireNoHome(tx,member.id);
    const [elsewhere] = await tx`SELECT 1 FROM home_profiles WHERE member_id=${owner.id}`;
    if (elsewhere) throw new AppError(409,'Leave the home you’re in before linking someone to your own.');
    await tx`INSERT INTO home_profiles (owner_id,member_id) VALUES (${owner.id},${member.id})`;
    await (await import('./home-invitations.server')).dropInvitations(tx,member.id);
    if (hash) await savePin(tx,member.id,hash);
    else if (member.role === 'admin') await requirePin(tx,member.id);
  });
}

export async function unlinkHomeMember(actor: SessionUser, id: unknown, asMember = false, sessionId?: string) {
  const profileId = checked(uuid,id);
  await getSql().begin(async tx => {
    const [profile] = await tx`SELECT p.id,p.member_id FROM home_profiles p JOIN users m ON m.id=p.member_id
      WHERE p.id=${profileId} AND m.password_hash IS NOT NULL
        AND (CASE WHEN ${asMember} THEN p.member_id ELSE p.owner_id END)=${actor.id} FOR UPDATE OF p`;
    if (!profile) throw new AppError(404,profileMissing);
    // Return a shared device to the picker instead of ending the owner's sign-in.
    if (asMember && sessionId) await tx`UPDATE sessions SET home_picker=true,home_profile_id=null,home_owner_verified=false,
      previous_token_hash=null,previous_valid_until=null WHERE id=${sessionId} AND home_profile_id=${profileId}`;
    await tx`DELETE FROM home_profiles WHERE id=${profileId}`;
    await tx`DELETE FROM notifications WHERE source_key=${'home-handover:'+profileId}`;
  });
}

// These act on the signed-in account, which on a shared device is the profile open there.
export async function listOwnHomeProfiles(user: SessionUser): Promise<OwnProfile[]> {
  const rows = await getSql()<{id:string;name:string;home:string;avatar:string|null;locked:boolean;managed:boolean;admin:boolean;username:string;displayName:string;nickname:string;handover:Date|null}[]>`
    SELECT p.id,coalesce(nullif(member.settings->>'homeNickname',''),nullif(member.settings#>>'{profile,displayName}',''),member.username) AS name,
      CASE WHEN p.handover_until > now() THEN p.handover_until END AS handover,
      coalesce(nullif(owner.settings#>>'{profile,displayName}',''),owner.username) AS home,
      member.settings#>>'{profile,avatar}' AS avatar,member.password_hash IS NULL AS managed,member.role='admin' AS admin,
      member.username,coalesce(member.settings#>>'{profile,displayName}','') AS "displayName",coalesce(member.settings->>'homeNickname','') AS nickname,
      EXISTS(SELECT 1 FROM profile_pins WHERE user_id=member.id) AS locked
    FROM home_profiles p JOIN users owner ON owner.id=p.owner_id JOIN users member ON member.id=p.member_id
    WHERE p.member_id=${user.id}
  `;
  return rows.map(row => ({ id:row.id, name:row.name, home:row.home, artwork:profileArtwork(row.avatar), locked:row.locked,
    managed:row.managed, mustLock:row.admin || undefined, handover:row.handover ? new Date(row.handover).toISOString() : undefined, account:row.managed ? undefined : { username:row.username, displayName:row.displayName, nickname:row.nickname } }));
}

export async function saveOwnHomeProfile(user: SessionUser, input: unknown) {
  const data = checked(ownProfileSchema,input);
  const hash = data.pin && data.locked !== false ? await protectProfilePin(data.pin) : null;
  const image = data.artwork === undefined ? undefined : chosenAvatar(data.artwork);
  const replaced = await getSql().begin(async tx => {
    const [profile] = await tx`SELECT id FROM home_profiles WHERE id=${data.id} AND member_id=${user.id} FOR UPDATE`;
    if (!profile) throw new AppError(404,profileMissing);
    await saveIdentity(tx,user.id,data,hash);
    return image === undefined ? undefined : setAccountImage(tx,user.id,image);
  });
  await pruneReplaced(replaced);
}

async function skipsSingleProfilePicker(ownerId: string) {
  const [owner] = await getSql()`SELECT settings->'skipSingleProfilePicker' IS DISTINCT FROM 'false'::jsonb AS skip FROM users WHERE id=${ownerId}`;
  return owner?.skip === true;
}

/** Signing in goes straight to the only profile unless the owner turned that off. */
export async function opensHomePicker(ownerId: string) {
  if (!await skipsSingleProfilePicker(ownerId)) return true;
  return (await homeProfilePicker(ownerId)).filter(profile => !profile.unavailable).length > 1;
}

/** `library` also asks an admin for libraries for them, or gives those where the owner is one. A link in place of one that still works keeps what was said. */
export async function offerHomePromotion(owner: SessionUser,id: unknown,library = false) {
  await requireFeature(owner.id,'homeProfiles');
  const profileId = checked(uuid,id), claim = randomToken(), hash = await hashToken(claim);
  const row = await getSql().begin(async tx => {
    await requireFeature(owner.id,'homeProfiles',tx);
    const [now] = await tx<{member_id:string;open:boolean;libraries:string[];made:boolean}[]>`SELECT p.member_id,p.libraries,coalesce(p.claim_expires_at>now(),false) AS open,
        coalesce(job.state='complete' AND job.remote_id IS NOT NULL AND job.authority_instance_id IS NOT NULL,false) AS made
      FROM home_profiles p JOIN users member ON member.id=p.member_id LEFT JOIN onboarding_provisioning job ON job.user_id=p.member_id
      WHERE p.id=${profileId} AND p.owner_id=${owner.id} AND member.password_hash IS NULL AND NOT member.disabled FOR UPDATE OF p`;
    if (!now) throw new AppError(404,profileMissing);
    if (library && !(now.made && now.libraries.length)) throw new AppError(409,'That takes libraries they have now, and a Jellyfin account Coast made for them.');
    await tx`UPDATE home_profiles SET claim_hash=${hash},claim_expires_at=now()+interval '24 hours' WHERE id=${profileId}`;
    return now;
  });
  if (!library || !row.open) await forgetAccess(row.member_id);
  if (library) await askForMember(owner,row.member_id,row.libraries.map(library=>library.split(':')[1]!));
  return claim;
}

export async function cancelHomePromotion(owner: SessionUser,id: unknown) {
  const profileId = checked(uuid,id);
  const [row] = await getSql().begin(async tx => {
    await requireFeature(owner.id,'homeProfiles',tx);
    return tx<{member_id:string}[]>`UPDATE home_profiles p SET claim_hash=null,claim_expires_at=null FROM users member
      WHERE p.id=${profileId} AND p.owner_id=${owner.id} AND member.id=p.member_id AND member.password_hash IS NULL RETURNING p.member_id`;
  });
  if (row) await forgetAccess(row.member_id);
}

/**
 * What stays of a home's access on an account of its own: nothing to play, and every limit there was. So an admin who says yes
 * later opens libraries within those limits. The age limit of a managed profile is Coast's own, and from here on Jellyfin has to keep it.
 */
function closedAccess(defaults:InviteDefaults,limit:number|null):InviteDefaults {
  const age = Math.min(limit ?? Infinity,defaults.jellyfin.MaxParentalRating ?? Infinity);
  const {EnableAllFolders:_all,...limits} = defaults.jellyfin;
  // How they lay out libraries only means something with libraries.
  const {GroupedFolders:_grouped,OrderedViews:_ordered,LatestItemsExcludes:_latest,MyMediaExcludes:_media,...configuration} = defaults.jellyfinConfiguration ?? {};
  return {...defaults,access:{},folders:[],jellyfin:{...limits,MaxParentalRating:Number.isFinite(age) ? age : null},jellyfinConfiguration:configuration};
}
type Claimed = { id:string; owner_id:string; member_id:string; maximum_rating:number|null; revision:string|null; state:string|null; lifecycle:string|null; remote_id:string|null; authority_instance_id:string|null; active_defaults:InviteDefaults|null };
const claimable = (db:Sql,claim:string) => db<Claimed[]>`
  SELECT p.id,p.owner_id,p.member_id,p.maximum_rating,job.xmin::text AS revision,job.state,job.lifecycle,job.remote_id,job.authority_instance_id,job.active_defaults
  FROM home_profiles p JOIN users member ON member.id=p.member_id AND member.password_hash IS NULL AND NOT member.disabled
  LEFT JOIN onboarding_provisioning job ON job.user_id=p.member_id
  WHERE p.claim_hash=${claim} AND p.claim_expires_at>now()`;
const claimGone = () => new AppError(404,'This profile invite has expired.');

/**
 * Closes every library on the Jellyfin account Coast made for them, before the account is theirs. Playing is an admin's to give. The
 * Jellyfin account itself stays, so that their yes has something to open. Without a way to do that it is let go of altogether.
 * Jellyfin being silent is no reason to: then they try again.
 */
async function closeAccess(profile:Claimed):Promise<InviteDefaults|null> {
  if (profile.state!=='complete' || !profile.remote_id || !profile.authority_instance_id || !['','active','apply-pending'].includes(profile.lifecycle ?? '')) return null;
  try {
    const {adapter} = await provisioningKeyAuthority(profile.authority_instance_id);
    // Where the home's own access can't be proved any more, the limits that were put on last count.
    const limits = await householdAccess(profile.owner_id,profile.id).then(({defaults})=>defaults,(cause:unknown)=>{
      if (profile.active_defaults && cause instanceof AppError && cause.status<500) return profile.active_defaults;
      throw cause;
    });
    const closed = closedAccess(limits,profile.maximum_rating), remote = await adapter.userForProvisioning(profile.remote_id);
    if (remote.Policy.IsAdministrator!==false || remote.Policy.IsDisabled===true) return null;
    await applyJellyfinPreset(adapter,profile.remote_id,remote,closed,profile.member_id,false,{},limits.jellyfinConfiguration);
    return closed;
  } catch (cause) {
    if (cause instanceof AppError && cause.status<500 || cause instanceof ProviderActionError) return null;
    void logDiagnostic('warn','application.failed',{operation:'settings',failure:classifyFailure(cause)});
    throw new AppError(503,'Jellyfin didn’t answer. Try again in a moment.');
  }
}

/** Coast looks again at what they can reach. */
async function lookAgain(memberId:string) {
  const [own] = await getSql()<{id:string}[]>`SELECT c.id FROM provider_connections c JOIN onboarding_provisioning p ON p.user_id=c.user_id AND p.authority_instance_id=c.instance_id
    WHERE c.user_id=${memberId} AND c.status='connected' LIMIT 1`;
  if (own) await getDb().transaction(tx=>enqueueInTransaction(tx,{userId:memberId,connectionId:own.id,kind:'jellyfin.sync',payload:{_jobPurpose:'scheduled'},compactionKey:'jellyfin.sync'}));
}

/** What an admin gives someone whose account came out of a home. Every limit they have stays, and the account stays a full one: it is not held to these libraries. */
export async function openLibraries(memberId:string,libraries:'all'|string[]) {
  const [job] = await getSql()<{remote_id:string;authority_instance_id:string;active_defaults:InviteDefaults;revision:string}[]>`
    SELECT remote_id,authority_instance_id,active_defaults,xmin::text AS revision FROM onboarding_provisioning WHERE user_id=${memberId} AND state='complete'
      AND remote_id IS NOT NULL AND authority_instance_id IS NOT NULL AND active_defaults IS NOT NULL AND lifecycle IN ('','active')`;
  if (!job) throw new AppError(409,'This needs a Jellyfin account Coast made for them.');
  const {EnableAllFolders:_all,...limits} = job.active_defaults.jellyfin;
  const next:InviteDefaults = {...job.active_defaults,folders:libraries==='all' ? [] : libraries,jellyfin:libraries==='all' ? {...limits,EnableAllFolders:true} : limits};
  const {adapter} = await provisioningKeyAuthority(job.authority_instance_id);
  await validatePresetLibraries(adapter,next.folders,next.jellyfin);
  const remote = await adapter.userForProvisioning(job.remote_id);
  if (remote.Policy.IsAdministrator!==false || remote.Policy.IsDisabled===true) throw new AppError(409,'Their Jellyfin account is switched off or runs the server. Look at it in Jellyfin first.');
  await applyJellyfinPreset(adapter,job.remote_id,remote,next,memberId,false,job.active_defaults.jellyfin,job.active_defaults.jellyfinConfiguration);
  const [kept] = await getSql()`UPDATE onboarding_provisioning SET active_defaults=${next}::jsonb,folders=(${{folders:next.folders}}::jsonb->'folders'),lifecycle='active',access_after=now(),updated_at=now()
    WHERE user_id=${memberId} AND xmin::text=${job.revision} RETURNING user_id`;
  if (!kept) throw new AppError(409,'Their access just changed. Look at it again.');
  await lookAgain(memberId);
}

/** Who a link is for, so the page can greet them. The link itself is the secret, so this says nothing else about anyone. */
export async function lookAtClaim(code: unknown) {
  const claim = await hashToken(checked(claimCode,code)), [profile] = await claimable(getSql(),claim);
  if (!profile) throw claimGone();
  const [row] = await getSql()<{name:string;face:string|null;home:string}[]>`SELECT coalesce(m.settings#>>'{profile,displayName}','') AS name,m.settings#>>'{profile,avatar}' AS face,
    coalesce(nullif(o.settings#>>'{profile,displayName}',''),o.username) AS home FROM users m,users o WHERE m.id=${profile.member_id} AND o.id=${profile.owner_id}`;
  // A picture they uploaded needs a session to be seen, so before there is one only a picked one shows.
  return { name:row.name, home:row.home, face:row.face && packArtwork(row.face)?.image };
}

/**
 * A managed profile becomes a Coast account with everything it had, and stays in the home as someone with an account of their
 * own. What they could play through the home ends. Coast is theirs to track with, and playing is what an admin said yes to, if anyone asked.
 */
export async function claimHomeProfile(input: unknown, visitor?: Visitor) {
  const data = checked(v.object({...accountSchema.entries,code:claimCode,pin:v.optional(v.union([v.literal(''),pinSchema]))}),input);
  const claim = await hashToken(data.code), [profile] = await claimable(getSql(),claim);
  if (!profile) throw claimGone();
  const passwordHash = await Bun.password.hash(data.password), pin = data.pin ? await protectProfilePin(data.pin) : null;
  const [taken] = await getSql()`SELECT 1 FROM users WHERE username=${data.username}`;
  if (taken) throw new AppError(409,'That username is already in use.','username_taken');
  const closed = await closeAccess(profile);
  try {
    const member = await getSql().begin(async tx => {
      await requireFeature(profile.owner_id,'homeProfiles',tx);
      await tx`SELECT id FROM home_profiles WHERE id=${profile.id} FOR UPDATE`;
      const [now] = await claimable(tx,claim);
      if (!now) throw claimGone();
      if (now.owner_id!==profile.owner_id || now.revision!==profile.revision || now.maximum_rating!==profile.maximum_rating)
        throw new AppError(409,'Something about this profile just changed. Try again.');
      // What a home gave or took away ends here, but whoever had the new interface keeps it.
      const [member] = await tx`UPDATE users SET username=${data.username},password_hash=${passwordHash},email=${data.email || null},
        settings=(settings-'featurePermissions') || CASE WHEN settings#>'{featurePermissions,newInterface}'='true'::jsonb
            THEN '{"featurePermissions":{"newInterface":true}}'::jsonb ELSE '{}'::jsonb END || jsonb_build_object('profile',
          coalesce(settings->'profile','{}'::jsonb) || ${data.displayName ? {displayName:data.displayName} : {}}::jsonb),
        access_defaults='{}'::jsonb WHERE id=${profile.member_id} RETURNING *`;
      await notePassword(tx,profile.member_id);
      await tx`UPDATE playback_sessions SET state='stopped',updated_at=now() WHERE user_id=${profile.member_id} AND state<>'stopped'`;
      if (closed) await tx`UPDATE onboarding_provisioning SET active_defaults=${closed}::jsonb,folders='[]'::jsonb,
        lifecycle='active',access_after=now(),updated_at=now() WHERE user_id=${profile.member_id}`;
      else {
        await tx`UPDATE provider_connections SET status='disconnected',credentials=null
          WHERE user_id=${profile.member_id} AND instance_id IN (
            SELECT authority_instance_id FROM onboarding_provisioning WHERE user_id=${profile.member_id}
          )`;
        await tx`DELETE FROM onboarding_provisioning WHERE user_id=${profile.member_id}`;
      }
      // The home owner could have set this PIN, so it does not follow a new account. One they choose now is theirs.
      await tx`DELETE FROM profile_pins WHERE user_id=${profile.member_id}`;
      if (pin) await savePin(tx,profile.member_id,pin);
      await tx`UPDATE home_profiles SET libraries='[]'::jsonb,maximum_rating=NULL,hide_unrated=false,policy='{"jellyfin":{}}'::jsonb,
        admin_suspended=false,claim_hash=NULL,claim_expires_at=NULL WHERE id=${profile.id}`;
      // Wherever the profile was open, it asks who is there again.
      await tx`UPDATE sessions SET home_picker=true,home_profile_id=NULL,home_owner_verified=false,previous_token_hash=NULL,previous_valid_until=NULL
        WHERE home_profile_id=${profile.id}`;
      await recordAccountEvent(tx,'account.promoted',profile.member_id,profile.member_id);
      return publicUser(member);
    });
    invalidateFeatureSubject(member.id); forgetGates();
    if (closed) await lookAgain(member.id);
    await claimAccess(member.id);
    return newSession(member,visitor);
  } catch (error) {
    if ((error as {errno?:string}).errno === '23505') throw new AppError(409,'That username is already in use.','username_taken');
    throw error;
  }
}
