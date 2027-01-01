import type { ScreenKind, MediaRelationship } from '#lib/media/model.js';
import type { ReadingKind, ReadingProvider, ReadingState, ReadingFormat, ReadingLocation, ReadingRereadRestore } from '#lib/reading/model.js';
import { sql } from 'drizzle-orm';
import {
  pgTable,
  pgView,
  uuid,
  text,
  timestamp,
  integer,
  smallint,
  bigint,
  boolean,
  date,
  real,
  doublePrecision,
  customType,
  primaryKey,
  uniqueIndex,
  index,
  check,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { jsonb } from './jsonb';

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();
export type MediaKind = ScreenKind;
export type WorkKind = ScreenKind | 'game' | 'artist' | 'album' | 'track' | 'book' | 'audiobook' | 'comic';
export type JsonObject = Record<string, unknown>;
export type ProfileSettings = {
  top?: import('../../profile/top').ProfileLook;
  displayName?: string;
  bio?: string;
  avatar?: string | null;
  backgroundMediaId?: string | null;
  backgroundImage?: string | null;
  backgroundMode?: 'fixed' | 'activity';
  backgroundPosition?: number;
  backgroundPositionX?: number;
  /** Retired settings that can still be present in stored profile JSON. */
  featuredMediaId?: string | null;
  featuredNote?: string;
  period?: 'month' | 'year' | 'all';
  favouriteKind?: 'all' | 'movie' | 'show' | 'album' | 'track' | 'game' | 'book' | 'comic';
  pinnedFavourites?: string[];
  favouriteOrder?: string[];
};
export type UserSettings = {
  action?: import('../../library').LibrarySurface;
  features?: import('../../features').FeatureChoices;
  featurePermissions?: import('../../features').FeaturePermissions;
  collection?: import('../../collection/preferences').CollectionPreferences;
  cardLayouts?: import('../../ui/cards/layout').CardLayouts;
  /** The new interface's cards: badges in order per corner, shape and caption. */
  cards?: import('../../card-places').CardPlaces;
  presenceAudience?: import('../../social/model').Audience;
  activityStatus?: import('../../social/status').StatusPreference;
  social?: import('../../social/model').SocialSettings;
  profile?: ProfileSettings;
  /** Shown instead of the display name in the home profile picker. */
  homeNickname?: string;
  /** Sign-in opens the only home profile directly unless this is false. */
  skipSingleProfilePicker?: boolean;
  shareDemand?: boolean;
  allowPlaybackSharing?: boolean;
  personalBitrateMbps?: number;
  sharedBitrateMbps?: number;
  listenThreshold?: number;
  syncConflictWinner?: string;
  clearPlaysOnUnwatch?: boolean;
  fullWidth?: boolean;
  miniSidebar?: boolean;
  pinnedFriends?: string[];
  playerPillSide?: 'middle' | 'right' | 'left';
  /** Where someone is, as their browser last said it. Nights and weeks are counted by it. */
  timeZone?: string;
  liquidGlass?: boolean;
  seasonalEffects?: import('../../seasonal/preferences').SeasonalPreferences;
  originalTitles?: boolean;
  monochromeMissing?: boolean;
  /** Where the new interface keeps its colours all the same. */
  monochromeExcept?: import('../../media/grey-areas').GreyArea[];
  sanitizeOddReadingPages?: boolean;
  region?: string;
  theme?: 'dark' | 'light' | 'system';
  subtitleLanguages?: string[];
  subtitlesAlways?: boolean;
  subtitlePrompt?: boolean;
  preferOriginalAudio?: boolean;
  autoplayNext?: boolean;
  autoplayCountdownSeconds?: number;
  notificationsSilenced?: boolean;
  notices?: import('../../notifications/calm').NoticeSettings;
  /** The emails they chose, and since when each is on. */
  emails?: import('../../emails/model').EmailChoices;
  emailsSince?: import('../../emails/model').EmailsSince;
  /** Busy with an end, or the last time that was: since when, until when, and what they were before. */
  busy?: import('../../social/status').Busy;
  notificationLevel?: 'silent' | 'normal' | 'persistent' | null;
};

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull(),
    passwordHash: text('password_hash'),
    email: text('email'),
    role: text('role').$type<'admin' | 'user'>().notNull().default('user'),
    /** The one admin who gets everywhere and whom nobody else changes. */
    owner: boolean('owner').notNull().default(false),
    /** The group whose access they have. Invite presets are the groups. */
    groupId: uuid('group_id').references((): AnyPgColumn => invitePresets.id, { onDelete: 'set null' }),
    settings: jsonb('settings').$type<UserSettings>().notNull().default({}),
    accessDefaults: jsonb('access_defaults').$type<import('../../auth/invites').CoastAccess>().notNull().default({}),
    membershipExpiresAt: timestamp('membership_expires_at', { withTimezone: true }),
    membershipExpiredAt: timestamp('membership_expired_at', { withTimezone: true }),
    disabled: boolean('disabled').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('users_username_unique').on(sql`lower(${t.username})`),
    index('users_account_order_idx').on(t.createdAt,t.id),
    index('users_membership_due_idx').on(t.membershipExpiresAt).where(sql`${t.membershipExpiresAt} is not null and ${t.membershipExpiredAt} is null`),
    check('users_role_check', sql`${t.role} in ('admin', 'user')`),
    check('users_owner_check', sql`not ${t.owner} or (${t.role} = 'admin' and not ${t.disabled} and ${t.membershipExpiresAt} is null)`),
    uniqueIndex('users_owner_unique').on(t.owner).where(sql`${t.owner}`),
    index('users_group_idx').on(t.groupId).where(sql`${t.groupId} is not null`),
  ]
);
export const userPresence = pgTable('user_presence', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  heartbeatAt: timestamp('heartbeat_at', { withTimezone: true }).notNull(),
  activeAt: timestamp('active_at', { withTimezone: true }),
});

/** When someone was last here. After six hours away it also keeps from when to when that was, until they skipped the greeting, and when they last left, as they can go again before they skip it. */
export const visits = pgTable('visits', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  seenAt: timestamp('seen_at', { withTimezone: true }).notNull(),
  awayAt: timestamp('away_at', { withTimezone: true }),
  leftAt: timestamp('left_at', { withTimezone: true }),
  backAt: timestamp('back_at', { withTimezone: true }),
});

export const homeProfiles = pgTable('home_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  memberId: uuid('member_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  libraries: jsonb('libraries').$type<string[]>().notNull().default([]),
  maximumRating: integer('maximum_rating'),
  hideUnrated: boolean('hide_unrated').notNull().default(false),
  policy: jsonb('policy').$type<Pick<import('../../auth/home-profile').ManagedProfileAccess,'jellyfin'|'jellyfinTimeZone'|'parts'>>().notNull().default({jellyfin:{}}),
  adminSuspended: boolean('admin_suspended').notNull().default(false),
  claimHash: text('claim_hash'),
  claimExpiresAt: timestamp('claim_expires_at', { withTimezone: true }),
  /** The owner offered this linked account the home, until then. */
  handoverUntil: timestamp('handover_until', { withTimezone: true }),
  createdAt: createdAt(),
}, t => [
  index('home_profiles_owner_order_idx').on(t.ownerId, t.createdAt, t.id),
  // An account can be in one home at a time.
  uniqueIndex('home_profiles_member_idx').on(t.memberId),
  uniqueIndex('home_profiles_claim_idx').on(t.claimHash).where(sql`${t.claimHash} is not null`),
  // A home is offered to one person at a time.
  uniqueIndex('home_profiles_handover_idx').on(t.ownerId).where(sql`${t.handoverUntil} is not null`),
]);

/** Someone with an account who was asked into a home. After a no it stays for a while, so that they aren't asked again right away. */
export const homeInvitations = pgTable('home_invitations', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  memberId: uuid('member_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  declinedAt: timestamp('declined_at', { withTimezone: true }),
  createdAt: createdAt(),
}, t => [uniqueIndex('home_invitations_pair_idx').on(t.ownerId, t.memberId), index('home_invitations_member_idx').on(t.memberId)]);

/** The PIN that opens an account's profile. It belongs to the account, whichever home it is in. */
export const profilePins = pgTable('profile_pins', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  pinHash: text('pin_hash').notNull(),
  failures: integer('failures').notNull().default(0),
  retryAt: timestamp('retry_at', { withTimezone: true }),
});

/** Home links, names and images as they were before they moved to the account. Nothing reads this at runtime. */
export const homeProfileLegacy = pgTable('home_profile_legacy', {
  profileId: uuid('profile_id').primaryKey(),
  ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  memberId: uuid('member_id').references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  artwork: text('artwork'),
  ownerProfile: boolean('owner_profile').notNull(),
  unlinked: boolean('unlinked').notNull(),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull(),
}, t => [
  index('home_profile_legacy_owner_idx').on(t.ownerId),
  index('home_profile_legacy_member_idx').on(t.memberId),
]);

/**
 * How an account is let in, beside its password. Without a row everything is as it always was: a password, nothing else.
 * `users.password_hash` stays filled for an account without a password, with one nobody knows, because an empty one means a managed profile.
 */
export const accountSecurity = pgTable('account_security', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  hasPassword: boolean('has_password').notNull().default(true),
  passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
  /** Someone else was in with it, so it has to change. */
  passwordKnownAt: timestamp('password_known_at', { withTimezone: true }),
  /** The address someone showed to be theirs. It counts only while it is still the account's email. */
  confirmedEmail: text('confirmed_email'),
  emailSignIn: boolean('email_sign_in').notNull().default(true),
  emailStep: boolean('email_step').notNull().default(false),
  /** A letter about every sign-in from somewhere new. The note inside Coast always comes. */
  emailAlerts: boolean('email_alerts').notNull().default(true),
  appSecret: text('app_secret'),
  /** The last time step an app code was taken for. Each one works once. */
  appStep: bigint('app_step', { mode: 'number' }),
}, t => [
  uniqueIndex('account_security_email_unique').on(t.confirmedEmail).where(sql`${t.confirmedEmail} is not null`),
]);

export const passkeys = pgTable('passkeys', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  credentialId: text('credential_id').notNull().unique(),
  publicKey: text('public_key').notNull(),
  counter: bigint('counter', { mode: 'number' }).notNull().default(0),
  transports: jsonb('transports').$type<string[]>().notNull().default([]),
  /** The address it belongs to. One made for another address does not work here. */
  host: text('host').notNull(),
  name: text('name').notNull(),
  createdAt: createdAt(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
}, t => [index('passkeys_user_idx').on(t.userId, t.createdAt)]);

export const recoveryCodes = pgTable('recovery_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: createdAt(),
}, t => [uniqueIndex('recovery_codes_user_code_unique').on(t.userId, t.codeHash)]);

/** A question Coast asked and waits for the answer to: a code, a link or a passkey. */
export const signInChallenges = pgTable('sign_in_challenges', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: text('kind').notNull(),
  /** Empty when nobody fits what was typed. The answer is then always wrong, and looks the same from outside. */
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  codeHash: text('code_hash'),
  linkHash: text('link_hash').unique(),
  data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, t => [index('sign_in_challenges_expiry_idx').on(t.expiresAt), index('sign_in_challenges_user_idx').on(t.userId)]);

/** The browsers an account was in. The browser keeps a random name of its own in a cookie; only its hash is here. */
export const userDevices = pgTable('user_devices', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull(),
  name: text('name').notNull(),
  kind: text('kind').$type<import('../../auth/sign-in').DeviceKind>().notNull(),
  address: text('address'),
  createdAt: createdAt(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [
  uniqueIndex('user_devices_user_token_unique').on(t.userId, t.tokenHash),
  index('user_devices_token_idx').on(t.tokenHash),
]);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    previousTokenHash: text('previous_token_hash'),
    previousValidUntil: timestamp('previous_valid_until', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
    homeProfileId: uuid('home_profile_id').references(() => homeProfiles.id, { onDelete: 'cascade' }),
    homePicker: boolean('home_picker').notNull().default(false),
    homeOwnerVerified: boolean('home_owner_verified').notNull().default(true),
    homeLinkHash: text('home_link_hash'),
    /** Whoever signed in has only just done so, and nobody picked a profile since. */
    homeFresh: boolean('home_fresh').notNull().default(false),
    /** The profile that is open came in without the account's password. An admin is a member here until they show who they are. */
    adminLocked: boolean('admin_locked').notNull().default(false),
    /** The browser it was made in, how, and from where. Empty for sign-ins from before Coast kept them. */
    deviceId: uuid('device_id').references(() => userDevices.id, { onDelete: 'set null' }),
    method: text('method').$type<import('../../auth/sign-in').SignInMethod>(),
    address: text('address'),
    /** From a browser this account was never in before, until someone says it was them. */
    strangeAt: timestamp('strange_at', { withTimezone: true }),
    /** Who last showed here that it is really them, and when. A home's session can hold someone else's profile. */
    provedAt: timestamp('proved_at', { withTimezone: true }),
    provedBy: uuid('proved_by'),
  },
  (t) => [
    index('sessions_user_idx').on(t.userId),
    index('sessions_expiry_idx').on(t.expiresAt),
    index('sessions_previous_token_idx').on(t.previousTokenHash).where(sql`${t.previousTokenHash} is not null`),
    index('sessions_device_idx').on(t.deviceId).where(sql`${t.deviceId} is not null`),
    index('sessions_home_profile_idx').on(t.homeProfileId).where(sql`${t.homeProfileId} is not null`),
  ]
);

export const apiTokens = pgTable('api_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  scopes: jsonb('scopes').$type<string[]>().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone:true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone:true }),
  lastUsedAt: timestamp('last_used_at', { withTimezone:true }),
  windowStartedAt: timestamp('window_started_at', { withTimezone:true }).notNull().defaultNow(),
  windowRequests: integer('window_requests').notNull().default(0),
  createdAt: createdAt(),
}, t => [index('api_tokens_user_idx').on(t.userId)]);

export const systemSettings = pgTable('system_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/** Stable shared identity; each medium continues to own its metadata and activity. */
export const works = pgTable('works', {
  id: uuid('id').primaryKey().defaultRandom(),
  category: text('category').notNull(),
  kind: text('kind').$type<WorkKind>().notNull(),
  createdAt: createdAt(),
}, (t) => [index('works_category_kind_idx').on(t.category, t.kind)]);

export const media = pgTable(
  'media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: text('kind').$type<MediaKind>().notNull(),
    title: text('title').notNull(),
    originalTitle: text('original_title'),
    overview: text('overview'),
    posterPath: text('poster_path'),
    backdropPath: text('backdrop_path'),
    releaseDate: date('release_date'),
    year: integer('year'),
    runtimeMinutes: integer('runtime_minutes'),
    genres: text('genres').array().notNull().default([]),
    catalogueExcluded: boolean('catalogue_excluded').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('media_title_idx').on(t.title),
    index('media_search_document_idx').using('gin', sql`coast_search_document(${t.title},${t.originalTitle})`),
    index('media_kind_idx').on(t.kind),
    // What comes out soon or just did, without going through every title.
    index('media_release_idx').on(t.releaseDate).where(sql`${t.releaseDate} is not null`),
    check('media_kind_check', sql`${t.kind} in ('movie','show','season','episode','collection')`),
  ]
);
export const movies = pgTable('movies', {
  mediaId: uuid('media_id')
    .primaryKey()
    .references(() => media.id, { onDelete: 'cascade' }),
  tagline: text('tagline'),
  status: text('status'),
});
export const shows = pgTable('shows', {
  mediaId: uuid('media_id')
    .primaryKey()
    .references(() => media.id, { onDelete: 'cascade' }),
  status: text('status'),
  network: text('network'),
});
export const seasons = pgTable(
  'seasons',
  {
    mediaId: uuid('media_id')
      .primaryKey()
      .references(() => media.id, { onDelete: 'cascade' }),
    showId: uuid('show_id')
      .notNull()
      .references(() => shows.mediaId, { onDelete: 'cascade' }),
    seasonNumber: integer('season_number').notNull(),
  },
  (t) => [uniqueIndex('seasons_show_number_unique').on(t.showId, t.seasonNumber)]
);
export const episodes = pgTable(
  'episodes',
  {
    mediaId: uuid('media_id')
      .primaryKey()
      .references(() => media.id, { onDelete: 'cascade' }),
    showId: uuid('show_id')
      .notNull()
      .references(() => shows.mediaId, { onDelete: 'cascade' }),
    seasonId: uuid('season_id').references(() => seasons.mediaId, { onDelete: 'set null' }),
    seasonNumber: integer('season_number').notNull(),
    episodeNumber: integer('episode_number').notNull(),
    isSpecial: boolean('is_special').notNull().default(false),
    runtimeMinutes: integer('runtime_minutes'),
  },
  (t) => [
    uniqueIndex('episodes_show_number_unique').on(t.showId, t.seasonNumber, t.episodeNumber),
    index('episodes_season_idx').on(t.seasonId),
  ]
);
/** TMDB sometimes keeps a season as a show of its own. A link says which season of which show it also is.
 * The episodes are stored once, with `part`. `showEpisodes` and `showSeasons` are where a show's own and linked ones meet. */
export type ShowLinkState = 'linked' | 'suggested' | 'removed';
export type ShowLinkShown = 'both' | 'all' | 'together' | 'own';
export const showLinks = pgTable('show_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  rootId: uuid('root_id').notNull().references(() => shows.mediaId, { onDelete: 'cascade' }),
  seasonNumber: integer('season_number').notNull(),
  partId: uuid('part_id').notNull().references(() => shows.mediaId, { onDelete: 'cascade' }),
  partSeason: integer('part_season').notNull().default(1),
  state: text('state').$type<ShowLinkState>().notNull().default('linked'),
  shown: text('shown').$type<ShowLinkShown>().notNull().default('all'),
  madeBy: text('made_by').$type<'coast' | 'admin'>().notNull().default('coast'),
  reason: text('reason').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex('show_links_pair_unique').on(t.rootId, t.seasonNumber, t.partId, t.partSeason),
  uniqueIndex('show_links_root_unique').on(t.rootId, t.seasonNumber).where(sql`${t.state}='linked'`),
  uniqueIndex('show_links_part_unique').on(t.partId, t.partSeason).where(sql`${t.state}='linked'`),
  check('show_links_state', sql`${t.state} in ('linked','suggested','removed')`),
  check('show_links_shown', sql`${t.shown} in ('both','all','together','own')`),
  check('show_links_made_by', sql`${t.madeBy} in ('coast','admin')`),
  check('show_links_not_self', sql`${t.rootId} <> ${t.partId}`),
  check('show_links_seasons', sql`${t.seasonNumber} > 0 and ${t.partSeason} > 0`),
]);
/** Only ask these for the episodes or seasons of a show. A linked one is in here once for each of its two shows. */
export const showSeasons = pgView('show_seasons', {
  showId: uuid('show_id').notNull(), mediaId: uuid('media_id').notNull(),
  seasonNumber: integer('season_number').notNull(), homeId: uuid('home_id').notNull(),
}).existing();
export const showEpisodes = pgView('show_episodes', {
  showId: uuid('show_id').notNull(), mediaId: uuid('media_id').notNull(), seasonId: uuid('season_id'),
  seasonNumber: integer('season_number').notNull(), episodeNumber: integer('episode_number').notNull(),
  isSpecial: boolean('is_special').notNull(), runtimeMinutes: integer('runtime_minutes'), homeId: uuid('home_id').notNull(),
}).existing();
export const episodeOrders = pgTable('episode_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  showId: uuid('show_id')
    .notNull()
    .references(() => shows.mediaId, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  provider: text('provider'),
  externalId: text('external_id'),
  isDefault: boolean('is_default').notNull().default(false),
});
export const episodeOrderItems = pgTable(
  'episode_order_items',
  {
    orderId: uuid('order_id')
      .notNull()
      .references(() => episodeOrders.id, { onDelete: 'cascade' }),
    episodeId: uuid('episode_id')
      .notNull()
      .references(() => episodes.mediaId, { onDelete: 'cascade' }),
    seasonNumber: integer('season_number').notNull(),
    episodeNumber: integer('episode_number').notNull(),
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.orderId, t.episodeId] }),
    uniqueIndex('episode_order_position_unique').on(t.orderId, t.position),
  ]
);
export const mediaRelationships = pgTable(
  'media_relationships',
  {
    parentId: uuid('parent_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    childId: uuid('child_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<MediaRelationship>().notNull(),
    position: integer('position').notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.parentId, t.childId, t.kind] }),
    // What a title is part of, whatever the link is. Without it every such question reads the whole table.
    index('media_relationships_child_idx').on(t.childId, t.kind, t.parentId),
    index('media_relationships_contains_child_idx').on(t.childId, t.position, t.parentId).where(sql`${t.kind} = 'contains'`),
    check('media_relationship_not_self', sql`${t.parentId} <> ${t.childId}`),
  ]
);
export const externalIds = pgTable(
  'external_ids',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    mediaKind: text('media_kind').$type<MediaKind>().notNull(),
  },
  (t) => [
    uniqueIndex('external_ids_identity_unique').on(t.provider, t.externalId, t.mediaKind),
    index('external_ids_media_idx').on(t.mediaId),
  ]
);

export const providerInstances = pgTable('provider_instances', {
  id: uuid('id').primaryKey().defaultRandom(),
  provider: text('provider').$type<'jellyfin' | 'trakt' | 'tmdb' | 'seerr' | 'igdb' | 'steam' | 'comic-vine' | 'discord'>().notNull(),
  name: text('name').notNull(),
  baseUrl: text('base_url').notNull(),
  serverIdentity: text('server_identity'),
  linkedMediaInstanceId: uuid('linked_media_instance_id'),
  credentials: text('credentials'),
  settings: jsonb('settings').$type<JsonObject>().notNull().default({}),
  enabled: boolean('enabled').notNull().default(true),
  createdAt: createdAt(),
});
export const syncAccounts = pgTable('sync_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  instanceId: uuid('instance_id').references(() => providerInstances.id, { onDelete: 'set null' }),
  provider: text('provider').notNull(),
  serverIdentity: text('server_identity').notNull(),
  externalUserId: text('external_user_id').notNull(),
  settings: jsonb('settings').$type<JsonObject>().notNull().default({}),
  verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('sync_accounts_identity_unique').on(t.userId, t.provider, t.serverIdentity, t.externalUserId)]);

export const providerConnections = pgTable(
  'provider_connections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountGeneration: uuid('account_generation').notNull().defaultRandom(),
    syncAccountId: uuid('sync_account_id').references(() => syncAccounts.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    instanceId: uuid('instance_id')
      .notNull()
      .references(() => providerInstances.id, { onDelete: 'cascade' }),
    externalUserId: text('external_user_id'),
    username: text('username'),
    credentials: text('credentials'),
    settings: jsonb('settings').$type<JsonObject>().notNull().default({}),
    status: text('status')
      .$type<'connected' | 'disconnected' | 'error'>()
      .notNull()
      .default('connected'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('connections_user_instance_unique').on(t.userId, t.instanceId),
    index('connections_instance_status_idx').on(t.instanceId, t.status),
  ]
);

/** What stands on someone's Discord profile now, so that it can be changed and taken down after a restart too. */
export const discordStatuses = pgTable('discord_statuses', {
  connectionId: uuid('connection_id').primaryKey().references(() => providerConnections.id, { onDelete: 'cascade' }),
  /** What Discord calls it, encrypted. Empty when the last try did not work. */
  token: text('token'),
  shown: jsonb('shown').$type<import('../../providers/discord/activity').Activity>(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  failures: integer('failures').notNull().default(0),
  /** Nothing is asked of Discord before that. */
  waitsUntil: timestamp('waits_until', { withTimezone: true }).notNull().defaultNow(),
});

export const userIdentities = pgTable('user_identities', {
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  externalUserId: text('external_user_id').notNull(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ columns: [t.instanceId, t.externalUserId] }),
  uniqueIndex('user_identities_user_instance_unique').on(t.userId, t.instanceId),
]);
export const providerItems = pgTable(
  'provider_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    instanceId: uuid('instance_id')
      .notNull()
      .references(() => providerInstances.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    kind: text('kind').$type<WorkKind>().notNull(),
    snapshot: jsonb('snapshot').$type<JsonObject>().notNull().default({}),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    // When a movie or an episode could first be played here. Empty until a round has seen that it can.
    arrivedAt: timestamp('arrived_at', { withTimezone: true }),
  },
  (t) => [
    index('provider_items_arriving_idx').on(t.id).where(sql`${t.arrivedAt} is null and ${t.kind} in ('movie','episode')`),
    index('provider_items_arrived_idx').on(t.arrivedAt).where(sql`${t.arrivedAt} is not null`),
    uniqueIndex('provider_items_identity_unique').on(t.instanceId, t.externalId),
    index('provider_items_instance_guid_idx').on(t.instanceId,sql`replace(lower(${t.externalId}),'-','')`),
    index('provider_items_media_idx').on(t.mediaId),
  ]
);
export const jellyfinCatalogueIssues = pgTable('jellyfin_catalogue_issues', {
  resolutionHash: text('resolution_hash'),
  retryAt: timestamp('retry_at', {withTimezone:true}),
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  externalId: text('external_id').notNull(),
  title: text('title').notNull(),
  kind: text('kind').notNull(),
  showTitle: text('show_title'),
  tmdbTitle: text('tmdb_title'),
  seasonNumber: integer('season_number'),
  episodeNumber: integer('episode_number'),
  providerIds: jsonb('provider_ids').$type<Record<string, string>>().notNull().default({}),
  reason: text('reason').notNull(),
  showId: uuid('show_id').references(() => shows.mediaId, { onDelete: 'set null' }),
  updatedAt: updatedAt(),
}, (t) => [
  primaryKey({ columns: [t.instanceId, t.externalId] }),
  index('jellyfin_catalogue_issues_recent_idx').on(t.updatedAt.desc(), t.instanceId, t.externalId),
]);
export const traktCatalogueIssues = pgTable('trakt_catalogue_issues', {
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  externalId: text('external_id').notNull(),
  title: text('title').notNull(),
  kind: text('kind').notNull(),
  showTitle: text('show_title'),
  seasonNumber: integer('season_number'),
  episodeNumber: integer('episode_number'),
  providerIds: jsonb('provider_ids').$type<Record<string, string>>().notNull().default({}),
  reason: text('reason').notNull(),
  updatedAt: updatedAt(),
}, (t) => [
  primaryKey({ columns: [t.instanceId, t.kind, t.externalId] }),
  index('trakt_catalogue_issues_recent_idx').on(t.updatedAt.desc(), t.instanceId, t.kind, t.externalId),
]);
const metadataColumns = () => ({
  title: text('title'),
  originalTitle: text('original_title'),
  overview: text('overview'),
  posterPath: text('poster_path'),
  backdropPath: text('backdrop_path'),
  releaseDate: date('release_date'),
  runtimeMinutes: integer('runtime_minutes'),
  genres: text('genres').array(),
  certificate: text('certificate'),
});
export const metadataSnapshots = pgTable(
  'metadata_snapshots',
  {
    contentHash: text('content_hash'),
    branchHash: text('branch_hash'),
    id: uuid('id').primaryKey().defaultRandom(),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    instanceId: uuid('instance_id').references(() => providerInstances.id, { onDelete: 'cascade' }),
    ...metadataColumns(),
    language: text('language').notNull().default('en'),
    region: text('region').notNull().default('GB'),
    raw: jsonb('raw').$type<JsonObject>().notNull().default({}),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Each holds what choosing a source needs, so a long list never opens the snapshots themselves.
    // The migration includes these as plain columns, for which Drizzle has no word.
    index('metadata_snapshots_dates_idx').on(t.mediaId, t.provider, t.updatedAt, t.id, t.releaseDate),
    index('metadata_snapshots_genres_idx').on(t.mediaId, t.provider, t.updatedAt, t.id, t.genres).where(sql`cardinality(${t.genres})>0`),
    index('metadata_snapshots_aired_idx').on(t.mediaId).where(sql`${t.raw}->>'firstAiredAt' is not null`),
    index('metadata_snapshots_loaded_idx').on(t.mediaId, t.region, t.updatedAt).where(sql`${t.provider}='tmdb' and ${t.raw}->>'detailLoaded'='true'`),
    index('metadata_snapshots_retry_idx').on(t.mediaId, t.region).where(sql`${t.provider}='tmdb' and ${t.raw}->>'maintenanceRetryAt' is not null`),
    index('metadata_snapshots_search_document_idx').using('gin', sql`coast_search_document(${t.title},${t.originalTitle})`),
    uniqueIndex('metadata_snapshot_source_unique').on(
      t.mediaId,
      t.provider,
      sql`coalesce(${t.instanceId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      t.language,
      t.region
    ),
  ]
);
export const metadataOverrides = pgTable('metadata_overrides', {
  mediaId: uuid('media_id')
    .primaryKey()
    .references(() => works.id, { onDelete: 'cascade' }),
  ...metadataColumns(),
  artwork:jsonb('artwork').$type<import('#lib/artwork.js').ArtworkImages>().notNull().default({}),
  updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: updatedAt(),
}, (t) => [index('metadata_overrides_search_document_idx').using('gin', sql`coast_search_document(${t.title},${t.originalTitle})`)]);
export type MetadataField =
  | 'title'
  | 'originalTitle'
  | 'overview'
  | 'posterPath'
  | 'backdropPath'
  | 'releaseDate'
  | 'runtimeMinutes'
  | 'genres'
  | 'certificate';
export const metadataLocks = pgTable(
  'metadata_locks',
  {
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    field: text('field').$type<MetadataField>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.field] })]
);
export const userMetadataPreferences = pgTable(
  'user_metadata_preferences',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    title: text('title'),
    posterPath: text('poster_path'),
    backdropPath: text('backdrop_path'),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.mediaId] }), index('user_metadata_preferences_search_document_idx').using('gin', sql`coast_search_document(${t.title})`)]
);

export type TrackingAction =
  | 'watch'
  | 'unwatch'
  | 'progress'
  | 'pause'
  | 'resume'
  | 'drop'
  | 'restore'
  | 'watchlist'
  | 'favourite'
  | 'collect';
export const trackingEvents = pgTable(
  'tracking_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    action: text('action').$type<TrackingAction>().notNull(),
    source: text('source').notNull().default('coast'),
    sourceEventId: text('source_event_id'),
    mergedInto: uuid('merged_into').references((): AnyPgColumn => trackingEvents.id, { onDelete: 'cascade' }),
    sequence: jsonb('sequence').$type<{
      kind: 'collection' | 'playlist';
      id: string;
      entryId: string;
    }>(),
    editionId: text('edition_id'),
    value: boolean('value'),
    positionSeconds: real('position_seconds'),
    durationSeconds: real('duration_seconds'),
    rewatch: boolean('rewatch').notNull().default(false),
    occurredAtKnown: boolean('occurred_at_known').notNull().default(true),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
    applied: boolean('applied').notNull().default(true),
    reviewReason: text('review_reason'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewDecision: text('review_decision').$type<'accepted' | 'ignored'>(),
  },
  (t) => [
    uniqueIndex('tracking_source_event_unique').on(t.userId, t.source, t.sourceEventId),
    index('tracking_history_idx').on(t.userId, t.mediaId, t.occurredAt),
    index('tracking_merged_event_idx').on(t.mergedInto).where(sql`${t.mergedInto} is not null`),
  ]
);
/** Imported event identities explicitly removed by the user, without retaining the watch record. */
export const removedTrackingSources = pgTable(
  'removed_tracking_sources',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    source: text('source').notNull(),
    sourceEventId: text('source_event_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.source, t.sourceEventId] })]
);
/** Exact, account-scoped identity seen on a dated Trakt history play. */
export type TraktWatchObservation = {
  eventHash: string; kind: 'movie' | 'episode'; checkedAt: string;
  ids: { trakt: number; tmdb?: number | null; tvdb?: number | null; imdb?: string | null };
};

/** A null watch ID retains the provider identity after a confirmed removal. */
export const watchProviderLinks = pgTable('watch_provider_links', {
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  reference: text('reference').notNull(),
  watchId: uuid('watch_id').references(() => trackingEvents.id, { onDelete: 'set null' }),
  jellyfinObservation: jsonb('jellyfin_observation').$type<{ playCount: number; positionSeconds: number }>(),
  traktAction: text('trakt_action'),
  traktObservation: jsonb('trakt_observation').$type<TraktWatchObservation>(),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().default(sql`clock_timestamp()`),
}, (t) => [
  primaryKey({ columns: [t.accountId, t.mediaId, t.reference] }),
  index('watch_provider_links_watch_idx').on(t.watchId).where(sql`${t.watchId} is not null`),
  uniqueIndex('watch_provider_links_trakt_ref_idx').on(t.accountId,t.reference).where(sql`${t.reference} ~ '^[0-9]+$'`),
]);
export const trackingState = pgTable(
  'tracking_state',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    watched: boolean('watched').notNull().default(false),
    playCount: integer('play_count').notNull().default(0),
    positionSeconds: real('position_seconds').notNull().default(0),
    durationSeconds: real('duration_seconds'),
    watchlist: boolean('watchlist').notNull().default(false),
    favourite: boolean('favourite').notNull().default(false),
    collected: boolean('collected').notNull().default(false),
    paused: boolean('paused').notNull().default(false),
    dropped: boolean('dropped').notNull().default(false),
    completedEpisodes: integer('completed_episodes').notNull().default(0),
    totalEpisodes: integer('total_episodes').notNull().default(0),
    lastWatchedAt: timestamp('last_watched_at', { withTimezone: true }),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.mediaId] }),
    index('tracking_state_media_idx').on(t.mediaId,t.userId),
    index('tracking_state_recent_idx').on(t.userId, t.updatedAt),
    index('tracking_state_paused_idx').on(t.userId, t.updatedAt).where(sql`${t.paused}`),
    check('tracking_nonnegative', sql`${t.playCount} >= 0 and ${t.positionSeconds} >= 0`),
  ]
);
export const upNext = pgTable(
  'up_next',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    addedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.mediaId] })]
);

export const rewatches = pgTable(
  'rewatches',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.mediaId] })]
);

export const editionProgress = pgTable(
  'edition_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    editionId: text('edition_id').notNull(),
    positionSeconds: real('position_seconds').notNull().default(0),
    durationSeconds: real('duration_seconds'),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.mediaId, t.editionId] })]
);
export const ratings = pgTable(
  'ratings',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    value: real('value').notNull(),
    source: text('source').notNull().default('coast'),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.mediaId] }),
    check(
      'ratings_half_stars',
      sql`${t.value} between 0.5 and 5 and ${t.value} * 2 = floor(${t.value} * 2)`
    ),
  ]
);
export const lists = pgTable(
  'lists',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    playlist: boolean('playlist').notNull().default(false),
    /** How its page shows it: by letter or as places. `chapters` is what lists that once stood in chapters still say, and those show their places. */
    layout: text('layout').$type<import('#lib/list-pages.js').ListLayout | 'chapters'>().notNull().default('letters'),
    /** Kept from when lists had chapters. Nothing reads or writes it. */
    chapters: jsonb('chapters').$type<{ id: string; name: string }[]>().notNull().default([]),
    playbackStartedAt: timestamp('playback_started_at', { withTimezone: true }),
    source: text('source').notNull().default('coast'),
    externalId: text('external_id'),
    sourceAccountId: uuid('source_account_id').references(() => syncAccounts.id),
    sourceConnectionId: uuid('source_connection_id').references(() => providerConnections.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('lists_user_idx').on(t.userId),
    check('lists_layout_check', sql`${t.layout} in ('letters','ranked','chapters')`),
    uniqueIndex('lists_source_identity_unique').on(t.userId, t.source, t.externalId, t.sourceAccountId),
  ]
);
export const listItems = pgTable(
  'list_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    listId: uuid('list_id')
      .notNull()
      .references(() => lists.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    /** Kept from when lists had chapters, like those of the list. */
    chapter: uuid('chapter'),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('list_items_position_idx').on(t.listId, t.position)]
);

export const availability = pgTable(
  'availability',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => providerConnections.id, { onDelete: 'cascade' }),
    providerItemId: uuid('provider_item_id')
      .notNull()
      .references(() => providerItems.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    /** What an episode belongs to. Database triggers keep both in step with the episode. */
    showId: uuid('show_id'),
    seasonId: uuid('season_id'),
    sourceId: text('source_id').notNull().default('default'),
    edition: text('edition'),
    container: text('container'),
    videoCodec: text('video_codec'),
    audioCodec: text('audio_codec'),
    bitrate: bigint('bitrate', { mode: 'number' }),
    width: integer('width'),
    height: integer('height'),
    durationSeconds: real('duration_seconds'),
    state: text('state')
      .$type<'available' | 'unavailable' | 'unknown'>()
      .notNull()
      .default('available'),
    source: jsonb('source').$type<JsonObject>().notNull().default({}),
    verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
    scanId: uuid('scan_id'),
    /** Since when it can be played, or since when it can't any more. A database trigger keeps it. Empty: from before Coast kept it, or it was away for less than a day. */
    since: timestamp('since', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('availability_source_unique').on(
      t.userId,
      t.connectionId,
      t.providerItemId,
      t.sourceId
    ),
    index('availability_user_media_idx').on(t.userId, t.mediaId),
    // Holds all it takes to answer what someone can play.
    index('availability_playable_idx').on(t.userId, t.connectionId, t.mediaId, t.showId, t.seasonId).where(sql`${t.state}='available'`),
    index('availability_since_idx').on(t.userId, t.since).where(sql`${t.state}='available' and ${t.since} is not null`),
    index('availability_expiry_idx').on(t.userId,t.connectionId,t.verifiedAt).where(sql`${t.state}='available' or (${t.state}='unavailable' and ${t.source}->>'authoritative'='true')`),
  ]
);
export const outboxActions = pgTable(
  'outbox_actions',
  {
    correlationId: uuid('correlation_id').notNull().defaultRandom(),
    id: uuid('id').primaryKey().defaultRandom(),
    accountGeneration: uuid('account_generation'),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    connectionId: uuid('connection_id').references(() => providerConnections.id, {
      onDelete: 'set null',
    }),
    kind: text('kind').notNull(),
    payload: jsonb('payload').$type<JsonObject>().notNull(),
    compactionKey: text('compaction_key'),
    state: text('state')
      .$type<'pending' | 'running' | 'failed' | 'succeeded' | 'cancelled'>()
      .notNull()
      .default('pending'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('outbox_taste_one_active_idx').on(t.kind).where(sql`${t.kind}='taste.refresh' and ${t.state} in ('pending','running','failed')`),
    index('outbox_pending_idx').on(t.state, t.nextAttemptAt),
    index('outbox_connection_order_idx').on(t.userId, t.connectionId, t.createdAt),
    index('outbox_maintenance_idx').on(t.connectionId, t.kind, t.state, t.updatedAt),
    index('outbox_success_generation_idx').on(t.connectionId, t.kind, t.accountGeneration, t.updatedAt.desc()).where(sql`${t.state}='succeeded'`),
    index('outbox_state_created_idx').on(t.state, t.createdAt),
  ]
);
/** Bounded queue-control membership and receipts commit with each canonical effect. */
export const taskControlCommands = pgTable('task_control_commands', {
  id:uuid('id').primaryKey(),
  actorId:uuid('actor_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  kind:text('kind').notNull(),
  instanceId:uuid('instance_id'),
  action:text('action').$type<'retry'|'cancel'|'promote'>().notNull(),
  status:text('status').$type<'incomplete'|'complete'|'abandoned'>().notNull(),
  targetIds:uuid('target_ids').array(),
  outcomes:jsonb('outcomes').$type<('updated'|'skipped')[]>(),
  total:integer('total').notNull(),
  updated:integer('updated').notNull().default(0),
  skipped:integer('skipped').notNull().default(0),
  revision:integer('revision').notNull().default(0),
  hasMore:boolean('has_more').notNull().default(false),
  blocked:boolean('blocked').notNull().default(false),
  lastError:text('last_error'),
  compactedAt:timestamp('compacted_at',{withTimezone:true}),
  createdAt:createdAt(),
  updatedAt:updatedAt(),
},t=>[
  index('task_control_actor_idx').on(t.actorId,t.createdAt.desc(),t.id.desc()).where(sql`${t.status}<>'incomplete'`),
  index('task_control_incomplete_idx').on(t.actorId,t.createdAt,t.id).where(sql`${t.status}='incomplete'`),
  index('task_control_compact_idx').on(t.updatedAt).where(sql`${t.status}<>'incomplete' and ${t.compactedAt} is null`),
  check('task_control_bounds',sql`${t.total} between 0 and 100 and ${t.updated}>=0 and ${t.skipped}>=0 and ${t.updated}+${t.skipped}<=${t.total} and ${t.revision}>=0`),
  check('task_control_state',sql`${t.action} in ('retry','cancel','promote') and ${t.status} in ('incomplete','complete','abandoned') and (${t.status}<>'complete' or ${t.updated}+${t.skipped}=${t.total})`),
  check('task_control_details',sql`(${t.compactedAt} is null and ${t.targetIds} is not null and ${t.outcomes} is not null and cardinality(${t.targetIds})=${t.total} and jsonb_typeof(${t.outcomes})='array' and jsonb_array_length(${t.outcomes})=${t.updated}+${t.skipped}) or (${t.compactedAt} is not null and ${t.status}<>'incomplete' and ${t.targetIds} is null and ${t.outcomes} is null)`),
]);
/** Complete upstream snapshots for resumable account imports. Never returned by
 * public/Jobs APIs; cursors and personal effects commit together. */
export const providerJobSnapshots = pgTable('provider_job_snapshots', {
  actionId: uuid('action_id').primaryKey().references(()=>outboxActions.id,{onDelete:'cascade'}),
  connectionId: uuid('connection_id').notNull().references(()=>providerConnections.id,{onDelete:'cascade'}),
  accountGeneration: uuid('account_generation').notNull(),
  data: jsonb('data').$type<JsonObject>().notNull(),
  updatedAt: updatedAt(),
}, t=>[index('provider_job_snapshot_retention_idx').on(t.updatedAt)]);

export const jobs = pgTable('jobs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  connectionId: uuid('connection_id').references(() => providerConnections.id, {
    onDelete: 'cascade',
  }),
  kind: text('kind').notNull(),
  state: text('state')
    .$type<'pending' | 'running' | 'failed' | 'succeeded' | 'cancelled'>()
    .notNull()
    .default('pending'),
  payload: jsonb('payload').$type<JsonObject>().notNull().default({}),
  progress: integer('progress').notNull().default(0),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
  lockedAt: timestamp('locked_at', { withTimezone: true }),
  lastError: text('last_error'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
/** Temporary account observations, never shared catalogue metadata. */
export const traktImportStages = pgTable('trakt_import_stages', {
  id: uuid('id').primaryKey().defaultRandom(),
  actionId: uuid('action_id').notNull().references(() => outboxActions.id, {onDelete:'cascade'}),
  connectionId: uuid('connection_id').notNull().references(() => providerConnections.id, {onDelete:'cascade'}),
  accountGeneration: uuid('account_generation').notNull(),
  category: text('category').notNull(),
  phase: text('phase').$type<'fetching'|'applying'|'cleaning'|'done'>().notNull().default('fetching'),
  nextPage: integer('next_page').notNull().default(1),
  activity: text('activity').notNull(),
  restarts: integer('restarts').notNull().default(0),
  cleanedThrough: uuid('cleaned_through'),
  imported: integer('imported').notNull().default(0),
  review: integer('review').notNull().default(0),
  unmatched: integer('unmatched').notNull().default(0),
  observationStartedAt: timestamp('observation_started_at', { withTimezone: true }),
  updatedAt: updatedAt(),
}, t => [uniqueIndex('trakt_import_stage_action_unique').on(t.actionId,t.category),index('trakt_import_stage_retention_idx').on(t.updatedAt)]);
export const traktImportRecords = pgTable('trakt_import_records', {
  stageId: uuid('stage_id').notNull().references(() => traktImportStages.id, {onDelete:'cascade'}),
  ordinal: integer('ordinal').notNull(),
  sortKey: text('sort_key').notNull(),
  record: jsonb('record').$type<import('#lib/providers/trakt/adapter.server.js').TraktRecord>().notNull(),
  applied: boolean('applied').notNull().default(false),
  observedMediaId: uuid('observed_media_id'),
}, t => [primaryKey({columns:[t.stageId,t.ordinal]}),index('trakt_import_records_apply_idx').on(t.stageId,t.sortKey,t.ordinal).where(sql`not ${t.applied}`),index('trakt_import_records_observed_idx').on(t.stageId,t.observedMediaId),
  index('trakt_import_records_history_id_idx').on(t.stageId, sql`(${t.record}->>'id')`)]);
export const syncCheckpoints = pgTable(
  'sync_checkpoints',
  {
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => providerConnections.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    cursor: text('cursor'),
    scanId: uuid('scan_id'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.connectionId, t.kind] })]
);
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    body: text('body'),
    level: text('level').$type<'silent' | 'normal' | 'persistent'>().notNull().default('normal'),
    locked: boolean('locked').notNull().default(false),
    sourceKey: text('source_key'),
    data: jsonb('data').$type<import('../../social/model').NotificationData>(),
    readAt: timestamp('read_at', { withTimezone: true }),
    dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
    toastHiddenAt: timestamp('toast_hidden_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('notifications_inbox_idx').on(t.userId, t.createdAt),
    uniqueIndex('notifications_source_unique').on(t.userId, t.sourceKey),
  ]
);
export const diagnostics = pgTable('diagnostics', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  kind: text('kind').notNull(),
  message: text('message').notNull(),
  detail: jsonb('detail').$type<JsonObject>().notNull().default({}),
  createdAt: createdAt(),
}, t => [index('diagnostics_retention_idx').on(t.createdAt)]);
export const subtitlePreferences = pgTable('subtitle_preferences',{
  userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  providerItemId:uuid('provider_item_id').notNull().references(()=>providerItems.id,{onDelete:'cascade'}),
  sourceId:text('source_id').notNull(),
  fingerprint:text('fingerprint').notNull(),
},t=>[primaryKey({columns:[t.userId,t.providerItemId,t.sourceId]})]);

export const subtitleDownloads = pgTable('subtitle_downloads',{
  providerItemId:uuid('provider_item_id').notNull().references(()=>providerItems.id,{onDelete:'cascade'}),
  sourceId:text('source_id').notNull(),
  fingerprint:text('fingerprint').notNull(),
  label:text('label').notNull(),
  createdAt:createdAt(),
  lastLoadedAt:timestamp('last_loaded_at',{withTimezone:true}),
  failedAt:timestamp('failed_at',{withTimezone:true}),
},t=>[primaryKey({columns:[t.providerItemId,t.sourceId,t.fingerprint]})]);

export const playbackSessions = pgTable('playback_sessions', {
  accountGeneration:uuid('account_generation'),
  shareId:uuid('share_id'),
  shareViewerId:uuid('share_viewer_id'),
  providerDeviceId:text('provider_device_id'),
  maxBitrate:integer('max_bitrate'),
  bitrateCeiling:integer('bitrate_ceiling'),
  /** What it would play at if nobody else watched. Nothing when it can't be lowered. */
  wantedBitrate:integer('wanted_bitrate'),
  /** Its part when an automation shares the bandwidth. */
  sharedBitrate:integer('shared_bitrate'),
  atHome:boolean('at_home').notNull().default(false),
  /** The automation that stopped it. */
  endedBy:text('ended_by'),
  /** It plays in someone's own mix, so it counts as watched and leaves their progress alone. */
  mix:boolean('mix').notNull().default(false),
  cleanupPending:boolean('cleanup_pending').notNull().default(false),
  cleanupAttemptedAt:timestamp('cleanup_attempted_at',{withTimezone:true}),
  mediaType: text('media_type').$type<'audio' | 'video'>().notNull().default('video'),
  playedSeconds: real('played_seconds').notNull().default(0),
  shareSegmentCoverage: customType<{data:string}>({dataType:()=> 'int8multirange'})('share_segment_coverage'),
  listenThreshold: integer('listen_threshold').notNull().default(50),
  listenRecorded: boolean('listen_recorded').notNull().default(false),
  correlationId: uuid('correlation_id').notNull().defaultRandom(),
  id: uuid('id').primaryKey().defaultRandom(),
  viewingId: uuid('viewing_id'),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id')
    .notNull()
    .references(() => works.id, { onDelete: 'cascade' }),
  connectionId: uuid('connection_id')
    .notNull()
    .references(() => providerConnections.id, { onDelete: 'cascade' }),
  providerItemId: uuid('provider_item_id')
    .notNull()
    .references(() => providerItems.id, { onDelete: 'cascade' }),
  sourceId: text('source_id').notNull(),
  edition: text('edition'),
  providerSessionId: text('provider_session_id'),
  sequence: jsonb('sequence').$type<{
    kind: 'collection' | 'playlist';
    id: string;
    entryId: string;
  }>(),
  delivery: text('delivery').$type<'direct' | 'hls' | 'transcode'>().notNull(),
  streamPath: text('stream_path').notNull(),
  positionSeconds: real('position_seconds').notNull().default(0),
  durationSeconds: real('duration_seconds'),
  state: text('state')
    .$type<'prepared' | 'active' | 'paused' | 'stopped'>()
    .notNull()
    .default('active'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [index('playback_sessions_viewing_idx').on(t.viewingId).where(sql`${t.viewingId} is not null`),index('playback_sessions_shared_cleanup_idx').on(t.cleanupAttemptedAt).where(sql`${t.cleanupPending}`),index('playback_sessions_share_viewer_idx').on(t.shareViewerId,t.createdAt).where(sql`${t.shareId} is not null`),index('playback_sessions_share_history_idx').on(t.updatedAt.desc(),t.id.desc()).where(sql`${t.shareId} is not null`)]);
/** Someone's own mix, like a channel with only what they have seen: how it goes, and what is on and comes after that. */
export const mixes = pgTable('mixes', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  often: text('often').$type<import('#lib/mix/order.js').Often>().notNull().default('sometimes'),
  /** Whether what was watched in it also goes to Trakt and Jellyfin. */
  tells: boolean('tells').notNull().default(false),
  /** What is on, and after it what comes next. */
  list: jsonb('list').$type<import('#lib/mix/model.js').Slot[]>().notNull().default([]),
  /** The last episode of each show that was on. */
  places: jsonb('places').$type<Record<string, string>>().notNull().default({}),
  /** What was on before, the newest last. */
  before: jsonb('before').$type<string[]>().notNull().default([]),
  /** How many episodes ago a movie was on. */
  since: integer('since').notNull().default(0),
  /** Where they are in what is on, and how much of it they saw. */
  positionSeconds: real('position_seconds').notNull().default(0),
  playedSeconds: real('played_seconds').notNull().default(0),
  updatedAt: updatedAt(),
});
export const mixTitles = pgTable('mix_titles', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.workId] }), index('mix_titles_work_idx').on(t.workId)]);
export const mediaRequests = pgTable(
  'media_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => media.id, { onDelete: 'cascade' }),
    instanceId: uuid('instance_id')
      .notNull()
      .references(() => providerInstances.id, { onDelete: 'cascade' }),
    externalId: text('external_id'),
    serverId: integer('server_id'),
    observedScanId: uuid('observed_scan_id'),
    playbackVerifiedSourceId: uuid('playback_verified_source_id'),
    is4k: boolean('is_4k').notNull().default(false),
    seasons: integer('seasons').array().notNull().default([]),
    state: text('state')
      .$type<'pending' | 'approved' | 'processing' | 'available' | 'declined' | 'cancelled' | 'failed'>()
      .notNull()
      .default('pending'),
    // Set by the database when the state becomes available and cleared when it leaves; null on older rows means unknown.
    readyAt: timestamp('ready_at', { withTimezone: true }),
    // Who said yes or no in Coast and when, and what they said with a no. An answer given in Seerr has only its time.
    answeredBy: uuid('answered_by').references(() => users.id, { onDelete: 'set null' }),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    declineReason: text('decline_reason'),
    // When it was counted towards how much its person may ask for. Each request counts once.
    countedAt: timestamp('counted_at', { withTimezone: true }),
    // Someone else asked for it in Seerr, and this person wants it too. `externalId` is that other request.
    joined: boolean('joined').notNull().default(false),
    // When its person last bumped it.
    bumpedAt: timestamp('bumped_at', { withTimezone: true }),
    // It may go once it is watched, and when admins were told so.
    removeWatched: boolean('remove_watched').notNull().default(false),
    removeToldAt: timestamp('remove_told_at', { withTimezone: true }),
    // A managed profile asked for it, and the owner of its home hasn't said yes. Until then nothing sends it and no admin is asked.
    homeWaits: boolean('home_waits').notNull().default(false),
    // Which owner said yes to that. An owner who answers requests in Seerr too isn't asked there again.
    homeYesBy: uuid('home_yes_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('requests_user_idx').on(t.userId, t.createdAt),
    index('requests_home_waits_idx').on(t.userId).where(sql`${t.homeWaits}`),
    index('requests_destination_idx').on(t.mediaId, t.instanceId),
  ]
);

/** Something wrong with a title. One row per problem, however many people have it. */
export const titleReports = pgTable('title_reports', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** The movie, the show, the book, the album, the song or the game itself. */
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  /** The season or the episode of the show it is about. The numbers stay when that row goes. */
  partId: uuid('part_id').references(() => media.id, { onDelete: 'set null' }),
  season: integer('season'),
  episode: integer('episode'),
  /** Who told it first. */
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  about: text('about').$type<import('../../reports/model').AboutId>().notNull(),
  sign: text('sign').notNull(),
  /** Seconds into it, when it was caught while it played. */
  moment: integer('moment'),
  device: text('device'),
  delivery: text('delivery').$type<'direct' | 'hls' | 'transcode'>(),
  stage: text('stage').$type<import('../../reports/model').Stage>().notNull().default('told'),
  reason: text('reason'),
  stageAt: timestamp('stage_at', { withTimezone: true }).notNull().defaultNow(),
  stageBy: uuid('stage_by').references(() => users.id, { onDelete: 'set null' }),
  /** Its issue in Seerr, whether that was open when both last agreed, and Seerr's own time of its last change. */
  seerrInstanceId: uuid('seerr_instance_id').references(() => providerInstances.id, { onDelete: 'set null' }),
  seerrIssueId: integer('seerr_issue_id'),
  seerrOpen: boolean('seerr_open'),
  seerrUpdated: text('seerr_updated'),
  /** Seerr has no place for it, or somebody removed it there, so it is only here from now on. */
  seerrOff: boolean('seerr_off').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [
  index('title_reports_work_idx').on(t.workId, t.createdAt),
  index('title_reports_open_idx').on(t.createdAt).where(sql`${t.stage} in ('told','looking')`),
  uniqueIndex('title_reports_seerr_unique').on(t.seerrInstanceId, t.seerrIssueId).where(sql`${t.seerrIssueId} is not null`),
  check('title_reports_about', sql`${t.about} in ('picture','sound','subtitles','pages','lyrics','other')`),
  check('title_reports_stage', sql`${t.stage} in ('told','looking','fixed','good','no')`),
  check('title_reports_moment', sql`${t.moment} >= 0`),
  check('title_reports_reason', sql`char_length(${t.reason}) between 1 and 2000`),
]);
/** Everyone who has it. They hear how it goes on. */
export const titleReportPeople = pgTable('title_report_people', {
  reportId: uuid('report_id').notNull().references(() => titleReports.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.reportId, t.userId] }), index('title_report_people_user_idx').on(t.userId)]);
/** What was said about it, here or in Seerr. */
export const titleReportWords = pgTable('title_report_words', {
  id: uuid('id').primaryKey().defaultRandom(),
  reportId: uuid('report_id').notNull().references(() => titleReports.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  /** Someone in Seerr who has no account here. */
  name: text('name'),
  body: text('body').notNull(),
  seerrCommentId: integer('seerr_comment_id'),
  createdAt: createdAt(),
}, t => [
  index('title_report_words_report_idx').on(t.reportId, t.createdAt, t.id),
  uniqueIndex('title_report_words_seerr_unique').on(t.reportId, t.seerrCommentId).where(sql`${t.seerrCommentId} is not null`),
  check('title_report_words_body', sql`char_length(${t.body}) between 1 and 2000 and btrim(${t.body}) <> ''`),
]);

/** Shows whose seasons ask for themselves: every new one (`new`), or the next one as someone gets near it (`auto`). */
export const requestFollows = pgTable(
  'request_follows',
  {
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id').notNull().references(() => media.id, { onDelete: 'cascade' }),
    instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
    is4k: boolean('is_4k').notNull().default(false),
    mode: text('mode').$type<'new' | 'auto'>().notNull().default('new'),
    // For `new`: the last season that was out when it was turned on. Only what comes after it is new.
    afterSeason: integer('after_season'),
    // For `auto`: the season that was last looked for.
    lookedFor: integer('looked_for'),
    // What it asks for may go once it is watched.
    removeWatched: boolean('remove_watched').notNull().default(false),
    checkedAt: timestamp('checked_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.mediaId] })]
);

/** Last observed provider value and the Coast value agreed with that connection. */
export const syncValues = pgTable(
  'sync_values',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id').references(() => syncAccounts.id),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => providerConnections.id, { onDelete: 'cascade' }),
    mediaId: uuid('media_id')
      .notNull()
      .references(() => works.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    remote: jsonb('remote').$type<JsonObject>().notNull(),
    agreed: jsonb('agreed').$type<JsonObject>(),
    conflict: boolean('conflict').notNull().default(false),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('sync_values_identity_unique').on(t.connectionId, t.mediaId, t.category)]
);

export const syncListValues = pgTable(
  'sync_list_values',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: uuid('account_id').references(() => syncAccounts.id),
    connectionId: uuid('connection_id')
      .notNull()
      .references(() => providerConnections.id, { onDelete: 'cascade' }),
    listId: uuid('list_id')
      .notNull()
      .references(() => lists.id, { onDelete: 'cascade' }),
    remote: jsonb('remote').$type<JsonObject>().notNull(),
    agreed: jsonb('agreed').$type<JsonObject>(),
    conflict: boolean('conflict').notNull().default(false),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('sync_list_values_identity_unique').on(t.connectionId, t.listId)]
);

/**
 * What was synced for an account that is not connected now, one row per value. The connection triggers move rows here
 * when an account is switched or removed, and back when it returns. The title or list may have gone in the meantime,
 * so neither is a foreign key; a row without one is left behind on the way back.
 */
export const parkedSyncValues = pgTable('parked_sync_values', {
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id').notNull(),
  category: text('category').notNull(),
  remote: jsonb('remote').$type<JsonObject>().notNull(),
  agreed: jsonb('agreed').$type<JsonObject>(),
  conflict: boolean('conflict').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.mediaId, t.category] })]);

export const parkedSyncListValues = pgTable('parked_sync_list_values', {
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id, { onDelete: 'cascade' }),
  listId: uuid('list_id').notNull(),
  remote: jsonb('remote').$type<JsonObject>().notNull(),
  agreed: jsonb('agreed').$type<JsonObject>(),
  conflict: boolean('conflict').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.accountId, t.listId] })]);

export const diagnosticSettingAudit = pgTable('diagnostic_setting_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  previousLevel: text('previous_level').notNull(),
  nextLevel: text('next_level').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Games have their own metadata, progress units and history; screen-provider queries stay scoped.
export const games = pgTable('games', {
  groupRootId:uuid('group_root_id').references(():AnyPgColumn=>games.id,{onDelete:'set null'}),
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  posterPath: text('poster_path'),
  backdropPath: text('backdrop_path'),
  overview: text('overview'),
  releaseDate: date('release_date'),
  catalogueFacts: jsonb('catalogue_facts').$type<import('#lib/games/model.js').GameCatalogueFacts>().notNull().default({}),
  platforms: text('platforms').array().notNull().default([]),
  genres: text('genres').array().notNull().default([]),
  developers: text('developers').array().notNull().default([]),
  publishers: text('publishers').array().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('games_group_root_idx').on(t.groupRootId),index('games_title_idx').on(t.title), index('games_search_document_idx').using('gin', sql`coast_search_document(${t.title})`),
  // Added to anything else, new facts make a list that grows with every refresh.
  check('games_catalogue_facts_object', sql`jsonb_typeof(${t.catalogueFacts}) = 'object'`)]);

export const gameExternalIds = pgTable('game_external_ids', {
  gameId: uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  externalId: text('external_id').notNull(),
}, (t) => [
  primaryKey({ columns: [t.provider, t.externalId] }),
  index('game_external_ids_game_idx').on(t.gameId),
]);

export const gamePlaythroughs = pgTable('game_playthroughs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  gameId: uuid('game_id').notNull().references(() => games.id, { onDelete: 'cascade' }),
  platform: text('platform'),
  status: text('status').$type<import('#lib/games/model.js').GameStatus>().notNull().default('planned'),
  progressPercent: real('progress_percent').notNull().default(0),
  repeat: boolean('repeat').notNull().default(false),
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index('game_playthroughs_user_game_idx').on(t.userId, t.gameId),
  check('game_playthroughs_status_check', sql`${t.status} in ('planned','in-progress','completed','paused','dropped')`),
  check('game_playthroughs_progress_check', sql`${t.progressPercent} between 0 and 100`),
  check('game_playthroughs_completion_check', sql`(${t.status} = 'completed') = (${t.completedAt} is not null)`),
]);

export const gameSessions = pgTable('game_sessions', {
  id: uuid('id').primaryKey(),
  playthroughId: uuid('playthrough_id').notNull().references(() => gamePlaythroughs.id, { onDelete: 'cascade' }),
  minutesPlayed: integer('minutes_played').notNull(),
  playedAt: timestamp('played_at', { withTimezone: true }).notNull(),
  note: text('note'),
  createdAt: createdAt(),
}, (t) => [
  index('game_sessions_playthrough_date_idx').on(t.playthroughId, t.playedAt),
  check('game_sessions_minutes_check', sql`${t.minutesPlayed} between 1 and 1440`),
]);

/** Shared music catalogue; artist source aliases retain their own provider identities. */
export const musicWorks = pgTable('music_works', {
  id: uuid('id').primaryKey().references(() => works.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  kind: text('kind').$type<'artist' | 'album' | 'track'>().notNull(),
  artistNames: text('artist_names').array().notNull().default([]),
  releaseDate: date('release_date'),
  year: integer('year'),
  durationSeconds: real('duration_seconds'),
  overview: text('overview'),
  genres: text('genres').array().notNull().default([]),
  membershipComplete: boolean('membership_complete').notNull().default(false),
  /** Stable album release used for ordered membership; recordings remain shared works. */
  selectedEditionId: uuid('selected_edition_id').references((): AnyPgColumn => workEditions.id, { onDelete: 'set null' }),
  updatedAt: updatedAt(),
});
export const musicArtists = pgTable('music_artists', {
  id: uuid('id').primaryKey().defaultRandom(),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  externalId: text('external_id').notNull(),
  name: text('name').notNull(),
}, (t) => [uniqueIndex('music_artists_identity_unique').on(t.instanceId, t.externalId),
  index('music_artists_work_idx').on(t.workId),
  index('music_artists_guid_idx').on(t.instanceId,sql`replace(lower(${t.externalId}),'-','')`)]);
export const musicCredits = pgTable('music_credits', {
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  artistId: uuid('artist_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  role: text('role').notNull(),
}, (t) => [primaryKey({ columns: [t.workId, t.artistId, t.role] }), index('music_credits_artist_work_idx').on(t.artistId,t.workId)]);
export const workIdentifiers = pgTable('work_identifiers', {
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  externalId: text('external_id').notNull(),
  kind: text('kind').$type<WorkKind>().notNull(),
}, (t) => [primaryKey({ columns: [t.provider, t.externalId, t.kind] }), index('work_identifiers_work_idx').on(t.workId)]);
export const workEditions = pgTable('work_editions', {
  id: uuid('id').primaryKey().defaultRandom(),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  instanceId: uuid('instance_id').references(() => providerInstances.id, { onDelete: 'cascade' }),
  externalId: text('external_id').notNull(),
  format: text('format'),
  metadata: jsonb('metadata').$type<JsonObject>().notNull().default({}),
}, (t) => [uniqueIndex('work_editions_identity_unique').on(t.instanceId, t.externalId),
  index('work_editions_guid_idx').on(t.instanceId,sql`replace(lower(${t.externalId}),'-','')`),
  index('work_editions_music_album_idx').on(t.instanceId,sql`replace(lower(${t.metadata}->>'albumExternalId'),'-','')`)]);

/** Reading metadata shares work identity; pages and private reading state stay independent of playback. */
export const readingWorks = pgTable('reading_works', {
  id: uuid('id').primaryKey().references(() => works.id, { onDelete: 'cascade' }),
  provider: text('provider').$type<ReadingProvider>().notNull(),
  externalId: text('external_id').notNull(),
  kind: text('kind').$type<ReadingKind>().notNull(),
  title: text('title').notNull(),
  overview: text('overview'),
  coverUrl: text('cover_url'),
  sourceUrl: text('source_url').notNull(),
  authors: text('authors').array().notNull().default([]),
  subjects: text('subjects').array().notNull().default([]),
  publishedYear: integer('published_year'),
  releaseDate: date('release_date'),
  editionIds: text('edition_ids').array().notNull().default([]),
  catalogueFacts: jsonb('catalogue_facts').$type<import('#lib/reading/model.js').ReadingCatalogueFacts>().notNull().default({}),
  pageCount: integer('page_count'),
  seriesTitle: text('series_title'),
  issueNumber: text('issue_number'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index('reading_works_kind_title_idx').on(t.kind, t.title, t.id),
  index('reading_works_authors_idx').using('gin', t.authors),
  index('reading_works_subjects_idx').using('gin', t.subjects),
  index('reading_works_search_document_idx').using('gin', sql`coast_search_document(${t.title},${t.seriesTitle},${t.authors})`),
  check('reading_works_provider_kind_check', sql`(${t.provider}='openlibrary' and ${t.kind} in ('book','comic')) or (${t.provider}='comic-vine' and ${t.kind}='comic')`),
  check('reading_works_page_count_check', sql`${t.pageCount} is null or ${t.pageCount} between 1 and 1000000`),
  check('reading_works_metadata_bounds_check', sql`length(${t.title}) between 1 and 500 and cardinality(${t.authors})<=50 and cardinality(${t.subjects})<=100`),
  check('reading_works_edition_ids_check', sql`cardinality(${t.editionIds})<=100`),
  check('reading_works_catalogue_facts_object', sql`jsonb_typeof(${t.catalogueFacts}) = 'object'`),
]);
/** Verified provider containers are distinct from editions of an individual work. */
export const readingGroups=pgTable('reading_groups',{
  id:uuid('id').primaryKey().defaultRandom(),
  provider:text('provider').$type<ReadingProvider>().notNull(),
  externalId:text('external_id').notNull(),
  kind:text('kind').$type<ReadingKind>().notNull(),
  title:text('title').notNull(),
},t=>[uniqueIndex('reading_groups_identity_idx').on(t.provider,t.externalId),
  check('reading_groups_identity_check',sql`${t.provider}='comic-vine' and ${t.kind}='comic' and ${t.externalId} ~ '^4050-[1-9][0-9]{0,14}$'`)]);
export const readingGroupMembers=pgTable('reading_group_members',{
  groupId:uuid('group_id').notNull().references(()=>readingGroups.id,{onDelete:'cascade'}),
  workId:uuid('work_id').notNull().references(()=>readingWorks.id,{onDelete:'cascade'}),
  position:text('position').notNull(),
},t=>[primaryKey({columns:[t.groupId,t.workId]}),index('reading_group_members_work_idx').on(t.workId)]);
export const readingProgress = pgTable('reading_progress', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => readingWorks.id, { onDelete: 'cascade' }),
  shelfKind: text('shelf_kind').$type<ReadingKind>(),
  state: text('state').$type<ReadingState>().notNull().default('planned'),
  page: integer('page').notNull().default(0),
  totalPages: integer('total_pages'),
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  bookmarkCycle: uuid('bookmark_cycle').notNull().default('00000000-0000-0000-0000-000000000000'),
  rereadRestore: jsonb('reread_restore').$type<ReadingRereadRestore>(),
  updatedAt: updatedAt(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.workId] }),
  index('reading_progress_user_state_idx').on(t.userId, t.state, t.updatedAt, t.workId),
  check('reading_progress_shelf_kind_check', sql`${t.shelfKind} in ('book','comic')`),
  check('reading_progress_state_check', sql`${t.state} in ('planned','reading','completed','paused','dropped')`),
  check('reading_progress_pages_check', sql`${t.page} between 0 and 1000000 and (${t.totalPages} is null or (${t.totalPages} between 1 and 1000000 and ${t.page}<=${t.totalPages}))`),
  check('reading_progress_completion_check', sql`(${t.state}='completed')=(${t.completedAt} is not null)`),
]);
/** What someone listens to: one book, however many files Jellyfin has for it. It joins a book Coast knows by `workId`, and is there without one too. */
export const audiobooks = pgTable('audiobooks', {
  id: uuid('id').primaryKey().defaultRandom(),
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  /** Its folder and album on that server, hashed: the path itself is nobody's business. */
  key: text('key').notNull(),
  title: text('title').notNull(),
  authors: text('authors').array().notNull().default([]),
  year: integer('year'),
  seconds: doublePrecision('seconds').notNull(),
  /** What Jellyfin says it is, when it says so: an Open Library id or an ISBN. */
  identifier: text('identifier'),
  /** The item whose picture is the cover. */
  coverItem: text('cover_item'),
  workId: uuid('work_id').references(() => readingWorks.id, { onDelete: 'set null' }),
  /** Someone said which book it is, or that it is none, so Coast no longer looks. */
  byHand: boolean('by_hand').notNull().default(false),
  /** When Coast last looked for its book. */
  lookedAt: timestamp('looked_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex('audiobooks_key_unique').on(t.instanceId, t.key),
  index('audiobooks_work_idx').on(t.workId),
  check('audiobooks_bounds_check', sql`length(${t.title}) between 1 and 500 and ${t.seconds}>0`),
]);
/** Its files, in the order to hear them. */
export const audiobookFiles = pgTable('audiobook_files', {
  audiobookId: uuid('audiobook_id').notNull().references(() => audiobooks.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  externalId: text('external_id').notNull(),
  title: text('title').notNull(),
  container: text('container'),
  seconds: doublePrecision('seconds').notNull(),
  /** Where chapters begin inside this file, in seconds, for a book that is one file. */
  chapters: jsonb('chapters').$type<{ at: number; title: string }[]>().notNull().default([]),
}, (t) => [primaryKey({ columns: [t.audiobookId, t.position] })]);
/** Who may hear it, as Jellyfin last said for their own account. */
export const audiobookAccess = pgTable('audiobook_access', {
  connectionId: uuid('connection_id').notNull().references(() => providerConnections.id, { onDelete: 'cascade' }),
  audiobookId: uuid('audiobook_id').notNull().references(() => audiobooks.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.connectionId, t.audiobookId] }), index('audiobook_access_user_idx').on(t.userId, t.audiobookId), index('audiobook_access_book_idx').on(t.audiobookId)]);
/** A seek back must keep the furthest place heard without moving the resume position. */
const heardBefore = () => ({
  furthestSeconds: doublePrecision('furthest_seconds').notNull().default(0),
  heardThrough: boolean('heard_through').notNull().default(false),
});
/** The one place someone is in it, in seconds from its very beginning. */
export const audiobookProgress = pgTable('audiobook_progress', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  audiobookId: uuid('audiobook_id').notNull().references(() => audiobooks.id, { onDelete: 'cascade' }),
  seconds: doublePrecision('seconds').notNull().default(0),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  ...heardBefore(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.audiobookId] }), index('audiobook_progress_book_idx').on(t.audiobookId), check('audiobook_progress_seconds_check', sql`${t.seconds}>=0`)]);
/** Verified reader sessions never grant another participant access to the underlying file. */
export const readingSessions = pgTable('reading_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => readingWorks.id, { onDelete: 'cascade' }),
  shareId: uuid('share_id').references(():AnyPgColumn=>playbackShares.id,{onDelete:'cascade'}),
  shareViewerId: uuid('share_viewer_id').references(():AnyPgColumn=>shareViewers.id,{onDelete:'cascade'}),
  connectionId: uuid('connection_id').references(() => providerConnections.id, { onDelete: 'cascade' }),
  accountGeneration: uuid('account_generation'),
  externalId: text('external_id'),
  format: text('format').$type<ReadingFormat>().notNull(),
  edition: text('edition').notNull(),
  bookmarkCycle: uuid('bookmark_cycle').notNull().default('00000000-0000-0000-0000-000000000000'),
  location: jsonb('location').$type<ReadingLocation>(),
  positionUpdatedAt: timestamp('position_updated_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, t => [
  uniqueIndex('reading_sessions_shared_viewer_idx').on(t.shareViewerId).where(sql`${t.shareViewerId} is not null and ${t.closedAt} is null`),
  index('reading_sessions_resume_idx').on(t.userId,t.workId,t.bookmarkCycle,t.edition,t.updatedAt),index('reading_sessions_expiry_idx').on(t.expiresAt),
  check('reading_sessions_format_check',sql`${t.format} in ('pdf','epub','cbz','cbr','cb7','cbt')`),
  check('reading_sessions_edition_check',sql`length(${t.edition}) between 1 and 200`),
  check('reading_sessions_check',sql`(${t.connectionId} is null)=(${t.externalId} is null)`),
  check('reading_sessions_check1',sql`${t.connectionId} is null or ${t.accountGeneration} is not null`),
  check('reading_sessions_share_check',sql`(${t.shareId} is null)=(${t.shareViewerId} is null) and (${t.shareId} is null or (${t.connectionId} is not null and ${t.location} is null))`),
]);
export const readingHistory = pgTable('reading_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => readingWorks.id, { onDelete: 'cascade' }),
  state: text('state').$type<ReadingState>().notNull(),
  page: integer('page').notNull(), totalPages: integer('total_pages'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [
  index('reading_history_user_work_idx').on(t.userId,t.workId,t.occurredAt,t.id),
  check('reading_history_state_check',sql`${t.state} in ('planned','reading','completed','paused','dropped')`),
  check('reading_history_page_check',sql`${t.page} between 0 and 1000000`),
  check('reading_history_total_pages_check',sql`${t.totalPages} between 1 and 1000000 and ${t.page}<=${t.totalPages}`),
]);
export const musicListenBatches = pgTable('music_listen_batches', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  batchId: uuid('batch_id').notNull(),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  tracks: uuid('tracks').array().notNull(),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.batchId] })]);
export const musicListens = pgTable('music_listens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  trackId: uuid('track_id').notNull().references(() => musicWorks.id, { onDelete: 'cascade' }),
  batchId: uuid('batch_id').notNull(),
  source: text('source').notNull().default('coast'),
  occurredAtKnown: boolean('occurred_at_known').notNull().default(true),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('music_listens_batch_unique').on(t.userId, t.trackId, t.batchId), index('music_listens_user_track_idx').on(t.userId, t.trackId)]);
export const musicProgress = pgTable('music_progress', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  trackId: uuid('track_id').notNull().references(() => musicWorks.id, { onDelete: 'cascade' }),
  playCount: integer('play_count').notNull().default(0),
  positionSeconds: real('position_seconds').notNull().default(0),
  durationSeconds: real('duration_seconds'),
  ...heardBefore(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.trackId] })]);
/** Intent survives unavailable mappings; only confirmed successful delivery clears it. */
export const reconciliationIntents = pgTable('reconciliation_intents', {
  accountGeneration: uuid('account_generation'),
  delivery: jsonb('delivery').$type<JsonObject>(),
  connectionId: uuid('connection_id').notNull().references(() => providerConnections.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  category: text('category').notNull(),
  value: jsonb('value').$type<JsonObject>().notNull(),
  version: uuid('version').notNull().defaultRandom(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.connectionId, t.workId, t.category] })]);
export const collectionProjectionEntries = pgTable('collection_projection_entries', {
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  attribution: text('attribution').$type<'pre-existing' | 'coast-added' | 'uncertain'>().notNull(),
  remote: jsonb('remote').$type<JsonObject>().notNull(),
  desired: boolean('desired').notNull().default(true),
  conflict: boolean('conflict').notNull().default(false),
  suppressed: boolean('suppressed').notNull().default(false),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.accountId, t.workId] })]);
// At most one pending or active history grant per destination. Kept out
// of public connection settings and invalidated by an account change.
export const historyPreviews = pgTable('history_previews', {
  connectionId: uuid('connection_id').primaryKey().references(() => providerConnections.id,{onDelete:'cascade'}),
  accountGeneration: uuid('account_generation').notNull(),
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id,{onDelete:'cascade'}),
  id: uuid('id').notNull().defaultRandom(),
  fingerprint: text('fingerprint').notNull(),
  approved: boolean('approved').notNull().default(false),
  createdAt: createdAt(),
});
export const collectionProjectionPreviews = pgTable('collection_projection_previews', {
  id: uuid('id').primaryKey().defaultRandom(),
  connectionId: uuid('connection_id').notNull().references(() => providerConnections.id, { onDelete: 'cascade' }),
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id),
  configurationVersion: uuid('configuration_version').notNull(),
  configuration: jsonb('configuration').$type<JsonObject>().notNull(),
  snapshot: jsonb('snapshot').$type<JsonObject>().notNull(),
  approved: boolean('approved').notNull().default(false),
  createdAt: createdAt(),
}, t => [index('collection_projection_preview_expiry_idx').on(t.createdAt).where(sql`${t.approved}=false`)]);


export const friendships = pgTable('friendships', {
  id: uuid('id').primaryKey().defaultRandom(),
  userA: uuid('user_a').notNull().references(() => users.id, {onDelete:'cascade'}),
  userB: uuid('user_b').notNull().references(() => users.id, {onDelete:'cascade'}),
  requestedBy: uuid('requested_by').notNull().references(() => users.id, {onDelete:'cascade'}),
  state: text('state').notNull().default('pending'),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, t => [uniqueIndex('friendships_pair_unique').on(t.userA,t.userB),check('friendships_pair_order',sql`${t.userA}<${t.userB}`),check('friendships_state',sql`${t.state} in ('pending','accepted','declined','cancelled','removed')`)]);
export const socialActivity = pgTable('social_activity', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id,{onDelete:'cascade'}),
  workId: uuid('work_id').notNull().references(() => works.id,{onDelete:'cascade'}),
  eventKind: text('event_kind').notNull(), section: text('section').notNull(),
  source: text('source').notNull(), sourceKey: text('source_key').notNull(),
  batchKey: text('batch_key'), dateKnown: boolean('date_known').notNull().default(true),
  occurredAt: timestamp('occurred_at', {withTimezone:true}).notNull().defaultNow(), createdAt: createdAt(),
}, t=>[uniqueIndex('social_activity_source_unique').on(t.userId,t.sourceKey),index('social_activity_feed_idx').on(t.userId,t.occurredAt,t.id)]);
export const socialReactions = pgTable('social_reactions', {
  userId: uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  targetKind: text('target_kind').notNull(), targetId: uuid('target_id').notNull(), emoji:text('emoji').notNull(),updatedAt:updatedAt(),
}, t => [
  primaryKey({ columns: [t.userId, t.targetKind, t.targetId] }),
  index('social_reactions_target_idx').on(t.targetKind, t.targetId),
  check('social_reaction_kind', sql`${t.targetKind} in ('work','activity','word')`),
  check('social_reaction_emoji', sql`${t.emoji} in ('❤️','😂','😮','😢','🔥')`),
]);

/** One conversation per title. Answers share their parent's place. A review uses the title's existing rating. */
export const socialWords = pgTable('social_words', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'comment' | 'review'>().notNull(),
  parentId: uuid('parent_id').references((): AnyPgColumn => socialWords.id, { onDelete: 'cascade' }),
  /** The exact episode, track or recording. Keep the marker if it disappears. Clearing it would move spoilers to the start. */
  placeId: uuid('place_id'),
  /** Whole seconds, pages or minutes played in that place. */
  at: integer('at'),
  finished: boolean('finished').notNull().default(false),
  body: text('body'),
  createdAt: createdAt(),
  editedAt: timestamp('edited_at', { withTimezone: true }),
}, t => [
  uniqueIndex('social_words_review_unique').on(t.userId, t.workId).where(sql`${t.kind} = 'review'`),
  index('social_words_work_idx').on(t.workId, t.kind, t.createdAt, t.id).where(sql`${t.parentId} is null`),
  index('social_words_user_idx').on(t.userId, t.createdAt, t.id).where(sql`${t.parentId} is null`),
  index('social_words_parent_idx').on(t.parentId, t.createdAt, t.id).where(sql`${t.parentId} is not null`),
  check('social_words_kind', sql`${t.kind} in ('comment','review')`),
  // A root can hold stars alone, or just the place and access rules for surviving answers.
  check('social_words_body', sql`case when ${t.body} is null then ${t.parentId} is null
    else char_length(${t.body}) between 1 and 2000 and btrim(${t.body}) <> '' end`),
  check('social_words_at', sql`${t.at} >= 0 and not ${t.finished} or ${t.at} is null`),
  check('social_words_reply', sql`${t.parentId} is null or ${t.kind} = 'comment' and ${t.parentId} <> ${t.id}`),
  check('social_words_whole', sql`(${t.kind} = 'comment' and ${t.parentId} is null)
    or (${t.placeId} is null and ${t.at} is null and not ${t.finished})`),
]);

/** A few friends who go through the same things. Nobody finds one: whoever is in it asks a friend of theirs. */
export const clubs = pgTable('clubs', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  /** Without one, whoever has been in it longest looks after it. See `coast_club_owner`. */
  ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
  /** Everyone in it may do what its owner does, but for ending it and handing it on. */
  shared: boolean('shared').notNull().default(false),
  createdAt: createdAt(),
}, t => [index('clubs_owner_idx').on(t.ownerId), check('clubs_name', sql`char_length(${t.name}) between 1 and 40 and btrim(${t.name}) <> ''`)]);

export const clubMembers = pgTable('club_members', {
  clubId: uuid('club_id').notNull().references(() => clubs.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
  /** Until then they are only asked, and see its name and who asks. */
  joinedAt: timestamp('joined_at', { withTimezone: true }),
  /** The others see how far they are in what the club is on, and the stars they gave it. */
  shares: boolean('shares').notNull().default(true),
  /** What came in the group chat after this is new. */
  chatReadAt: timestamp('chat_read_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.clubId, t.userId] }), index('club_members_user_idx').on(t.userId), index('club_members_invited_by_idx').on(t.invitedBy)]);

/** What a club is on, and what it has finished. It can go through the same one again later. */
export const clubTracks = pgTable('club_tracks', {
  id: uuid('id').primaryKey().defaultRandom(),
  clubId: uuid('club_id').notNull().references(() => clubs.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  /** Who picked it. */
  addedBy: uuid('added_by').references(() => users.id, { onDelete: 'set null' }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
}, t => [
  uniqueIndex('club_tracks_now_unique').on(t.clubId, t.workId).where(sql`${t.finishedAt} is null`),
  index('club_tracks_club_idx').on(t.clubId, t.finishedAt, t.startedAt), index('club_tracks_work_idx').on(t.workId), index('club_tracks_added_by_idx').on(t.addedBy),
]);

/** What was said about one of them, at the place it was said, by the same rules as `socialWords`. Only the club reads it. */
export const clubWords = pgTable('club_words', {
  id: uuid('id').primaryKey().defaultRandom(),
  trackId: uuid('track_id').notNull().references(() => clubTracks.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id').references((): AnyPgColumn => clubWords.id, { onDelete: 'cascade' }),
  placeId: uuid('place_id'),
  at: integer('at'),
  finished: boolean('finished').notNull().default(false),
  /** Gone once its writer took it back, while answers to it still stand. */
  body: text('body'),
  createdAt: createdAt(),
  editedAt: timestamp('edited_at', { withTimezone: true }),
}, t => [
  index('club_words_track_idx').on(t.trackId, t.createdAt, t.id), index('club_words_user_idx').on(t.userId), index('club_words_parent_idx').on(t.parentId),
  check('club_words_body', sql`case when ${t.body} is null then ${t.parentId} is null else char_length(${t.body}) between 1 and 2000 and btrim(${t.body}) <> '' end`),
  check('club_words_at', sql`${t.at} >= 0 and not ${t.finished} or ${t.at} is null`),
  check('club_words_reply', sql`${t.parentId} is null or ${t.parentId} <> ${t.id} and ${t.placeId} is null and ${t.at} is null and not ${t.finished}`),
]);

/** The group chat: about nothing in particular, so everyone in the club reads all of it. */
export const clubMessages = pgTable('club_messages', {
  id: uuid('id').primaryKey().defaultRandom(),
  clubId: uuid('club_id').notNull().references(() => clubs.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  createdAt: createdAt(),
  editedAt: timestamp('edited_at', { withTimezone: true }),
}, t => [
  index('club_messages_club_idx').on(t.clubId, t.createdAt, t.id), index('club_messages_user_idx').on(t.userId),
  check('club_messages_body', sql`char_length(${t.body}) between 1 and 2000 and btrim(${t.body}) <> ''`),
]);

/** What someone felt about a comment or a message. It goes with that. */
export const clubReactions = pgTable('club_reactions', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  wordId: uuid('word_id').references(() => clubWords.id, { onDelete: 'cascade' }),
  messageId: uuid('message_id').references(() => clubMessages.id, { onDelete: 'cascade' }),
  emoji: text('emoji').notNull(),
  updatedAt: updatedAt(),
}, t => [
  uniqueIndex('club_reactions_word_unique').on(t.wordId, t.userId), uniqueIndex('club_reactions_message_unique').on(t.messageId, t.userId), index('club_reactions_user_idx').on(t.userId),
  check('club_reactions_target', sql`num_nonnulls(${t.wordId}, ${t.messageId}) = 1`),
  check('club_reactions_emoji', sql`${t.emoji} in ('❤️','😂','😮','😢','🔥')`),
]);

/** What could come next, and why. */
export const clubIdeas = pgTable('club_ideas', {
  id: uuid('id').primaryKey().defaultRandom(),
  clubId: uuid('club_id').notNull().references(() => clubs.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  why: text('why'),
  createdAt: createdAt(),
}, t => [
  uniqueIndex('club_ideas_work_unique').on(t.clubId, t.workId), index('club_ideas_work_idx').on(t.workId), index('club_ideas_user_idx').on(t.userId),
  check('club_ideas_why', sql`${t.why} is null or char_length(${t.why}) between 1 and 140`),
]);
export const clubVotes = pgTable('club_votes', {
  ideaId: uuid('idea_id').notNull().references(() => clubIdeas.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.ideaId, t.userId] }), index('club_votes_user_idx').on(t.userId)]);

export const socialRecommendations = pgTable('social_recommendations', {
  id:uuid('id').primaryKey().defaultRandom(), senderId:uuid('sender_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  recipientId:uuid('recipient_id').notNull().references(()=>users.id,{onDelete:'cascade'}),workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
  state:text('state').notNull().default('pending'),/** What they say about it, for the one who gets it. */ note:text('note'),createdAt:createdAt(),updatedAt:updatedAt(),
},t=>[uniqueIndex('social_recommendation_pending_unique').on(t.senderId,t.recipientId,t.workId).where(sql`${t.state}='pending'`),check('social_recommendation_state',sql`${t.state} in ('pending','saved','dismissed')`),
  check('social_recommendation_note',sql`char_length(${t.note}) between 1 and 200`)]);
export const socialCheckins = pgTable('social_checkins',{
  id:uuid('id').primaryKey().defaultRandom(),userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),state:text('state').notNull().default('active'),
  mode:text('mode').$type<'timed' | 'manual'>().notNull().default('timed'),
  expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),createdAt:createdAt(),updatedAt:updatedAt(),
},t=>[uniqueIndex('social_checkin_active_unique').on(t.userId).where(sql`${t.state}='active'`),check('social_checkin_state',sql`${t.state} in ('active','cancelled','completed')`),
  check('social_checkin_mode',sql`${t.mode} in ('timed','manual')`)]);
export const socialLiveState = pgTable('social_live_state',{
  connectionId:uuid('connection_id').primaryKey().references(()=>providerConnections.id,{onDelete:'cascade'}),
  accountGeneration:uuid('account_generation').notNull(),workId:uuid('work_id').references(()=>works.id,{onDelete:'set null'}),
  remoteId:text('remote_id'),expiresAt:timestamp('expires_at',{withTimezone:true}),checkedAt:timestamp('checked_at',{withTimezone:true}).notNull().defaultNow(),historyCursor:timestamp('history_cursor',{withTimezone:true}),
});
export const socialLiveDeliveries=pgTable('social_live_deliveries',{
 connectionId:uuid('connection_id').notNull().references(()=>providerConnections.id,{onDelete:'cascade'}),
 checkinId:uuid('checkin_id').notNull().references(()=>socialCheckins.id,{onDelete:'cascade'}),
 accountGeneration:uuid('account_generation').notNull(),remoteId:text('remote_id'),remoteStartedAt:timestamp('remote_started_at',{withTimezone:true}),
 state:text('state').notNull().default('uncertain'),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.connectionId,t.checkinId]})]);

/** Completion evidence survives outbox housekeeping and is scoped to the actual account. */
export const socialScrobbleDeliveries = pgTable('social_scrobble_deliveries', {
  connectionId: uuid('connection_id').notNull().references(() => providerConnections.id, {onDelete:'cascade'}),
  sessionId: uuid('session_id').notNull(),
  workId: uuid('work_id').notNull().references(() => works.id, {onDelete:'cascade'}),
  accountGeneration: uuid('account_generation').notNull(),
  remoteId: text('remote_id'),
  state: text('state').notNull().default('uncertain'),
  updatedAt: updatedAt(),
}, t => [primaryKey({columns:[t.connectionId,t.sessionId]})]);

/** Invite redemption and onboarding are server-owned, never editable user preferences. */
export const invitePresets = pgTable('invite_presets', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  defaults: jsonb('defaults').$type<import('../../auth/invites').InviteDefaults>().notNull(),
  /** What of Coast the people in the group get, by feature. Only what is named here is the group's to say. */
  features: jsonb('features').$type<import('../../features').FeatureChoices>().notNull().default({}),
  /** What of Jellyfin the group leaves to Everyone, by right. It stands filled in among the defaults. Nothing is a group from before this, which leaves open what it never said. */
  openRights: jsonb('open_rights').$type<string[]>(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [uniqueIndex('invite_presets_name_idx').on(sql`lower(${t.name})`)]);

export const registrationInvites = pgTable('registration_invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  tokenHash: text('token_hash').notNull().unique(),
  /** Where it was sent, and the code only that letter holds. Joining with it shows that the address is theirs. */
  email: text('email'),
  emailTokenHash: text('email_token_hash').unique(),
  /** The short code on the ticket in that letter, kept with Coast's own key. */
  emailCodeHash: text('email_code_hash').unique(),
  provisionConnectionId:uuid('provision_connection_id').references(()=>providerConnections.id,{onDelete:'set null'}),
  provisionInstanceId:uuid('provision_instance_id').references(()=>providerInstances.id,{onDelete:'set null'}),
  provisionGeneration:uuid('provision_generation'),
  provisionFolders:jsonb('provision_folders').$type<string[]>(),
  presetId: uuid('preset_id').references(() => invitePresets.id, {onDelete:'set null'}),
  presetName: text('preset_name'),
  defaults: jsonb('defaults').$type<import('../../auth/invites').InviteDefaults>(),
  /** The rights that were changed for this invite alone, so they stay theirs over the group. Not known of one from before this was kept. */
  ownRights: jsonb('own_rights').$type<string[]>(),
  label: text('label').notNull().default(''),
  maxUses: integer('max_uses').notNull().default(1),
  claimCount: integer('claim_count').notNull().default(0),
  memberIssued: boolean('member_issued').notNull().default(false),
  approvalIssued: boolean('approval_issued').notNull().default(false),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedBy: uuid('used_by').references(() => users.id, { onDelete: 'set null' }),
  usedAt: timestamp('used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: createdAt(),
}, t => [index('registration_invite_expiry_idx').on(t.expiresAt).where(sql`${t.usedAt} is null`), index('registration_invite_revoked_idx').on(t.revokedAt).where(sql`${t.usedAt} is null and ${t.revokedAt} is not null`),
  index('registration_invite_order_idx').on(t.createdAt,t.id),
  index('registration_invite_issuer_idx').on(t.createdBy,t.createdAt,t.id),
  check('registration_invite_uses_check',sql`${t.claimCount} between 0 and ${t.maxUses} and ${t.maxUses} between 1 and 50`),
]);
export const inviteClaims = pgTable('invite_claims', {
  id: uuid('id').primaryKey().defaultRandom(),
  inviteId: uuid('invite_id').notNull().references(() => registrationInvites.id,{onDelete:'cascade'}),
  userId: uuid('user_id').unique().references(() => users.id,{onDelete:'set null'}),
  username: text('username').notNull(),
  addInviter: boolean('add_inviter').notNull().default(false),
  readyAt: timestamp('ready_at',{withTimezone:true}),
  setupFailedAt: timestamp('setup_failed_at',{withTimezone:true}),
  createdAt: createdAt(),
}, t => [index('invite_claims_invite_idx').on(t.inviteId,t.createdAt,t.id)]);
export const memberInviteGrants = pgTable('member_invite_grants', {
  userId: uuid('user_id').primaryKey().references(() => users.id,{onDelete:'cascade'}),
  presetId: uuid('preset_id').notNull().references(() => invitePresets.id,{onDelete:'cascade'}),
  quota: integer('quota').notNull().default(3),
}, t => [check('member_invite_quota_check',sql`${t.quota} between 1 and 50`)]);
export const memberInviteRequests = pgTable('member_invite_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id,{onDelete:'cascade'}),
  presetId: uuid('preset_id').references(() => invitePresets.id,{onDelete:'restrict'}),
  note: text('note').notNull().default(''),
  state: text('state').$type<'pending'|'approved'|'denied'|'issued'>().notNull().default('pending'),
  createdAt: createdAt(),
}, t => [index('member_invite_request_state_idx').on(t.state,t.createdAt,t.id), uniqueIndex('member_invite_request_open_idx').on(t.userId).where(sql`${t.state} in ('pending','approved')`)]);
export const accountAudit = pgTable('account_audit', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: uuid('actor_id').references(() => users.id,{onDelete:'set null'}),
  subjectId: uuid('subject_id'),
  event: text('event').notNull(),
  details: jsonb('details').$type<Record<string,unknown>>(),
  createdAt: createdAt(),
}, t => [index('account_audit_order_idx').on(t.createdAt,t.id), index('account_audit_subject_idx').on(t.subjectId,t.createdAt,t.id)]);
export const userOnboarding = pgTable('user_onboarding', {
  requiredProvider: text('required_provider').$type<'jellyfin'|'trakt'|'either'|'none'>().notNull().default('jellyfin'),
  importsStartedAt: timestamp('imports_started_at', {withTimezone:true}),
  traktConnectionId: uuid('trakt_connection_id').references(()=>providerConnections.id,{onDelete:'set null'}),
  traktAccountGeneration: uuid('trakt_account_generation'),
  importJobs: jsonb('import_jobs').$type<Record<string,string>>().notNull().default({}),
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  connectionId: uuid('connection_id').references(() => providerConnections.id, { onDelete: 'set null' }),
  accountGeneration: uuid('account_generation'),
  requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
});
export const syncedRooms = pgTable('synced_rooms', {
  id: uuid('id').primaryKey().defaultRandom(),
  hostId: uuid('host_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id').references(() => works.id, { onDelete: 'cascade' }),
  mediaType: text('media_type').$type<'audio' | 'video' | 'reading'>().notNull(),
  reading: jsonb('reading').$type<ReadingLocation>(),
  readingFormat: text('reading_format').$type<ReadingFormat>(),
  edition: text('edition').notNull().default(''),
  durationSeconds: real('duration_seconds').notNull(),
  positionSeconds: real('position_seconds').notNull().default(0),
  paused: boolean('paused').notNull().default(true),
  bufferingPaused: boolean('buffering_paused').notNull().default(false),
  bufferingPolicy: text('buffering_policy').$type<'together' | 'catch-up'>().notNull().default('together'),
  settings: jsonb('settings').$type<import('#lib/playback/synced/model.js').PartySettings>().notNull().default({playback:'host',controllers:[],invitations:'host',acceptInvites:true,readyCheck:false,hostDisconnect:'wait',queue:'host'}),
  queue: jsonb('queue').$type<string[]>().notNull().default([]),
  queueIndex: integer('queue_index').notNull().default(0),
  revision: integer('revision').notNull().default(1),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  updatedAt: updatedAt(),
  createdAt: createdAt(),
}, t => [index('synced_rooms_host_idx').on(t.hostId), index('synced_rooms_expiry_idx').on(t.createdAt).where(sql`${t.endedAt} is null`), index('synced_rooms_retention_idx').on(t.endedAt).where(sql`${t.endedAt} is not null`),check('synced_rooms_reading_format_check',sql`${t.readingFormat} in ('pdf','epub','cbz','cbr','cb7','cbt')`)]);
export const syncedParticipants = pgTable('synced_participants', {
  roomId: uuid('room_id').notNull().references(() => syncedRooms.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  playbackId: uuid('playback_id').references(() => playbackSessions.id, { onDelete: 'set null' }),
  readingSessionId: uuid('reading_session_id').references(() => readingSessions.id, { onDelete: 'set null' }),
  joined: boolean('joined').notNull().default(false),
  buffering: boolean('buffering').notNull().default(false),
  ready: boolean('ready').notNull().default(false),
  unavailable: boolean('unavailable').notNull().default(false),
  heartbeatAt: timestamp('heartbeat_at', { withTimezone: true }),
}, t => [primaryKey({ columns: [t.roomId, t.userId] }), index('synced_participants_user_idx').on(t.userId)]);
/** Who was at a party and what it showed last: written down just before its room is deleted, so an evening with friends can be found again. */
export const partyNights = pgTable('party_nights', {
  roomId: uuid('room_id').notNull(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  mediaId: uuid('media_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
}, t => [primaryKey({ columns: [t.roomId, t.userId] }), index('party_nights_user_idx').on(t.userId, t.startedAt), index('party_nights_media_idx').on(t.mediaId)]);
/**
 * What people said and how they reacted in a party. Kept for good: the room row is deleted a week after
 * it ended, so its id, the title and the second stay here without a reference to it.
 */
export const syncedMessages = pgTable('synced_messages', {
  /** Rises within a room, with gaps from other rooms, and is never used again after a delete. */
  number: bigint('number', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  roomId: uuid('room_id').notNull(),
  senderId: uuid('sender_id').references(() => users.id, { onDelete: 'set null' }),
  /** Said in the party of a shared link, whose id is the room then. These are deleted once the link is over. */
  viewerId: uuid('viewer_id').references((): AnyPgColumn => shareViewers.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'message' | 'reaction'>().notNull(),
  body: text('body').notNull(),
  target: bigint('target', { mode: 'number' }).references((): AnyPgColumn => syncedMessages.number, { onDelete: 'set null' }),
  mediaId: uuid('media_id'),
  mediaTitle: text('media_title'),
  second: integer('second'),
  /** The host took it out of the live chat. */
  hidden: boolean('hidden').notNull().default(false),
  createdAt: createdAt(),
}, t => [
  index('synced_messages_room_idx').on(t.roomId, t.number),
  index('synced_messages_sender_idx').on(t.senderId),
  index('synced_messages_viewer_idx').on(t.viewerId).where(sql`${t.viewerId} is not null`),
  index('synced_messages_target_idx').on(t.target).where(sql`${t.target} is not null`),
  check('synced_messages_kind_check', sql`${t.kind} in ('message','reaction')`),
]);

/** Provider totals are observations, never fabricated Coast play sessions. */
export const gameAccountState = pgTable('game_account_state', {
  accountId: uuid('account_id').notNull().references(() => syncAccounts.id, {onDelete:'cascade'}),
  gameId: uuid('game_id').notNull().references(() => games.id, {onDelete:'cascade'}),
  appId: text('app_id').notNull(),
  owned: boolean('owned').notNull().default(true),
  minutesPlayed: integer('minutes_played').notNull().default(0),
  recentMinutes: integer('recent_minutes').notNull().default(0),
  lastPlayedAt: timestamp('last_played_at',{withTimezone:true}),
  hasStats: boolean('has_stats').notNull().default(false),
  observedAt: timestamp('observed_at', { withTimezone: true }).notNull().defaultNow(),
  achievementsAt: timestamp('achievements_at',{withTimezone:true}),
  achievementsAttemptedAt: timestamp('achievements_attempted_at',{withTimezone:true}),
}, t => [primaryKey({columns:[t.accountId,t.appId]}),index('game_account_state_game_idx').on(t.gameId)]);
export const gameAchievements = pgTable('game_achievements', {
  id: uuid('id').primaryKey().defaultRandom(),
  gameId: uuid('game_id').notNull().references(() => games.id,{onDelete:'cascade'}),
  provider: text('provider').notNull(),
  appId: text('app_id').notNull(),
  externalId: text('external_id').notNull(),
  name: text('name').notNull(), description: text('description').notNull().default(''),
  hidden: boolean('hidden').notNull().default(false),
  icon: text('icon'), lockedIcon: text('locked_icon'), updatedAt: updatedAt(),
},t=>[uniqueIndex('game_achievement_identity_unique').on(t.gameId,t.provider,t.appId,t.externalId)]);
export const gameAchievementProgress = pgTable('game_achievement_progress', {
  accountId: uuid('account_id').notNull().references(()=>syncAccounts.id,{onDelete:'cascade'}),
  achievementId: uuid('achievement_id').notNull().references(()=>gameAchievements.id,{onDelete:'cascade'}),
  unlocked: boolean('unlocked').notNull(), unlockedAt: timestamp('unlocked_at',{withTimezone:true}), updatedAt: updatedAt(),
},t=>[primaryKey({columns:[t.accountId,t.achievementId]})]);
export const gameAchievementStates=pgTable('game_achievement_states',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 achievementId:uuid('achievement_id').notNull().references(()=>gameAchievements.id,{onDelete:'cascade'}),
 unlocked:boolean('unlocked').notNull(),unlockedAt:timestamp('unlocked_at',{withTimezone:true}),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.userId,t.achievementId]})]);

/** Shared sourced game credits, linked by stable IMDb identity. */
export const gamePeople = pgTable('game_people', {
 imdbId:text('imdb_id').primaryKey(),name:text('name').notNull(),tmdbId:integer('tmdb_id'),portrait:text('portrait'),
 profile:jsonb('profile').$type<import('#lib/media/details.js').PersonDetails>(),
 matchCheckedAt:timestamp('match_checked_at',{withTimezone:true}),updatedAt:updatedAt(),
},t=>[index('game_people_tmdb_idx').on(t.tmdbId),check('game_people_imdb_id',sql`${t.imdbId} ~ '^nm[0-9]+$'`)]);
export const gameCredits = pgTable('game_credits', {
 gameId:uuid('game_id').notNull().references(()=>games.id,{onDelete:'cascade'}),
 personImdbId:text('person_imdb_id').notNull().references(()=>gamePeople.imdbId,{onDelete:'cascade'}),
 characters:jsonb('characters').$type<string[]>().notNull().default([]),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.gameId,t.personImdbId]}),index('game_credits_person_idx').on(t.personImdbId,t.gameId)]);

/** Replay evidence and deliveries commit with their domain mutation. */
export const apiIdempotency = pgTable('api_idempotency', {
 tokenId: uuid('token_id').notNull().references(()=>apiTokens.id,{onDelete:'cascade'}),
 key: text('key').notNull(), requestHash:text('request_hash').notNull(),
 response:text('response').notNull(), status:integer('status').notNull(),
 createdAt:createdAt(),
},t=>[primaryKey({columns:[t.tokenId,t.key]})]);
export const apiWebhooks = pgTable('api_webhooks', {
 id:uuid('id').primaryKey().defaultRandom(),userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 tokenId:uuid('token_id').notNull().references(()=>apiTokens.id,{onDelete:'cascade'}),
 url:text('url').notNull(),secret:text('secret').notNull(),events:jsonb('events').$type<string[]>().notNull(),
 enabled:boolean('enabled').notNull().default(true),createdAt:createdAt(),
},t=>[index('api_webhooks_user_idx').on(t.userId)]);

/** Where an admin has the news of the server sent. `api_webhooks` are something else: what one person does, for an app of theirs. */
export const serverWebhooks = pgTable('server_webhooks', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  format: text('format').$type<import('#lib/webhooks/model.js').Format>().notNull(),
  // Both encrypted: with some of them the address alone lets anyone write there. `host` is what may be shown.
  address: text('address').notNull(),
  secret: text('secret'),
  host: text('host').notNull(),
  home: boolean('home').notNull().default(false),
  on: boolean('on').notNull().default(true),
  // Each kind that is sent, with the time from which on.
  kinds: jsonb('kinds').$type<Partial<Record<import('#lib/webhooks/model.js').NewsKind, string>>>().notNull(),
  wrong: text('wrong'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  createdAt: createdAt(),
});
/** News on its way. What went out stays a few days, so nothing is said twice. */
export const serverWebhookSends = pgTable('server_webhook_sends', {
  id: uuid('id').primaryKey().defaultRandom(),
  webhookId: uuid('webhook_id').notNull().references(() => serverWebhooks.id, { onDelete: 'cascade' }),
  keys: text('keys').array().notNull().default([]),
  news: jsonb('news').$type<import('#lib/webhooks/model.js').News>().notNull(),
  state: text('state').$type<'waiting' | 'sent' | 'dropped'>().notNull().default('waiting'),
  attempts: integer('attempts').notNull().default(0),
  nextAt: timestamp('next_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [index('server_webhook_sends_idx').on(t.webhookId, t.state, t.createdAt)]);

/**
 * What was sent to someone by email, or waits for it. It holds what the email is about and not its words: those are written when it goes out,
 * so one that says nothing any more isn't sent. The rows stay for a while, so the same thing is told once.
 */
export const emailSends = pgTable('email_sends', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<import('../../emails/model').EmailKind | 'news'>().notNull(),
  /** Everything it tells of. */
  keys: text('keys').array().notNull().default([]),
  about: jsonb('about').$type<import('../emails/kinds.server').About>().notNull(),
  state: text('state').$type<'waiting' | 'sent' | 'dropped'>().notNull().default('waiting'),
  attempts: integer('attempts').notNull().default(0),
  nextAt: timestamp('next_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [index('email_sends_user_idx').on(t.userId, t.kind, t.createdAt), index('email_sends_due_idx').on(t.nextAt).where(sql`${t.state}='waiting'`)]);

export const onboardingProvisioning = pgTable('onboarding_provisioning',{
 userId:uuid('user_id').primaryKey().references(()=>users.id,{onDelete:'cascade'}),
 connectionId:uuid('connection_id').references(()=>providerConnections.id,{onDelete:'set null'}),
 authorityInstanceId:uuid('authority_instance_id').references(()=>providerInstances.id,{onDelete:'set null'}),
 accountGeneration:uuid('account_generation').notNull(),folders:jsonb('folders').$type<string[]>().notNull(),
 remoteId:text('remote_id'),managedPassword:text('managed_password'),state:text('state').notNull().default('pending'),updatedAt:updatedAt(),
 lifecycle: text('lifecycle').notNull().default(''),
 accessAfter: timestamp('access_after',{withTimezone:true}),
 activeDefaults: jsonb('active_defaults').$type<import('../../auth/invites').InviteDefaults>(),
});

export const mediaPlans = pgTable('media_plans',{
 id:uuid('id').primaryKey().defaultRandom(),userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),startsAt:timestamp('starts_at',{withTimezone:true}).notNull(),
 party:boolean('party').notNull().default(false),friends:jsonb('friends').$type<string[]>().notNull().default([]),
 state:text('state').notNull().default('scheduled'),createdAt:createdAt(),
 /** What whoever plans a party calls it. */
 name:text('name'),
 /** What a planned party shows, one after another. Empty for a plan nobody was asked to. */
 titles:jsonb('titles').$type<string[]>().notNull().default([]),
 /** Minutes between two of them. */
 pause:integer('pause').notNull().default(15),
 /** The moments everyone who is asked can choose from. Until one is settled, `startsAt` is the first of them. */
 slots:jsonb('slots').$type<string[]>().notNull().default([]),
 /** Whose picture its ticket has, or its color. */
 look:text('look'),note:text('note'),
 /** What whoever comes may do. */
 lets:jsonb('lets').$type<Pick<import('#lib/planning/parties.js').PartyLets,'bring'|'suggest'|'control'>&Partial<import('#lib/planning/parties.js').PartyRules>>().notNull().default({bring:false,suggest:false,control:false}),
 /** Minutes before it that everyone is reminded. */
 remind:integer('remind').notNull().default(15),
 /** By title, who would like to have it on too. */
 ideas:jsonb('ideas').$type<Record<string,string[]>>().notNull().default({}),
 /** An evening of this club. */
 clubId:uuid('club_id').references(()=>clubs.id,{onDelete:'set null'}),
},t=>[index('media_plans_user_start_idx').on(t.userId,t.startsAt),index('media_plans_club_idx').on(t.clubId).where(sql`${t.clubId} is not null`)]);

/** Who is asked to a planned party, and what they said. */
export const mediaPlanGuests = pgTable('media_plan_guests',{
 planId:uuid('plan_id').notNull().references(()=>mediaPlans.id,{onDelete:'cascade'}),
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 answer:text('answer').$type<'asked'|'yes'|'no'>().notNull().default('asked'),
 /** Which of the moments they can make. */
 slots:jsonb('slots').$type<string[]>().notNull().default([]),
 /** When they would rather have it. */
 wish:timestamp('wish',{withTimezone:true}),createdAt:createdAt(),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.planId,t.userId]}),index('media_plan_guests_user_idx').on(t.userId)]);

export const playbackShares = pgTable('playback_shares',{
 id:uuid('id').primaryKey().defaultRandom(),ownerId:uuid('owner_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),connectionId:uuid('connection_id').notNull().references(()=>providerConnections.id,{onDelete:'cascade'}),
 sourceId:text('source_id'),edition:text('edition'),
 target:text('target').$type<'website'|'vrchat'>().notNull().default('website'),
 videoCodec:text('video_codec').$type<'h264'|'hevc'>().notNull().default('h264'),
 accountGeneration:uuid('account_generation').notNull(),tokenHash:text('token_hash').notNull().unique(),
 encryptedToken:text('encrypted_token'),
 together:boolean('together').notNull().default(false),expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
 autoRevoke:boolean('auto_revoke').notNull().default(false),trackProgress:boolean('track_progress').notNull().default(false),
 completedAt:timestamp('completed_at',{withTimezone:true}),
 /** Which page it opens, whether that says who sent it, and when everyone watches together. */
 page:text('page').$type<'classic'|'next'>().notNull().default('classic'),signed:boolean('signed').notNull().default(false),startsAt:timestamp('starts_at',{withTimezone:true}),
 claimedAt:timestamp('claimed_at',{withTimezone:true}),revokedAt:timestamp('revoked_at',{withTimezone:true}),
 positionSeconds:real('position_seconds').notNull().default(0),durationSeconds:real('duration_seconds').notNull().default(0),paused:boolean('paused').notNull().default(true),updatedAt:updatedAt(),createdAt:createdAt(),
},t=>[index('playback_shares_owner_idx').on(t.ownerId),
 index('playback_shares_auto_revoke_idx').on(t.expiresAt).where(sql`${t.autoRevoke} and ${t.revokedAt} is null`),
 check('playback_shares_page_check',sql`${t.page} in ('classic','next')`),
 check('playback_shares_target_check',sql`${t.target} in ('website','vrchat')`),
 check('playback_shares_codec_check',sql`${t.videoCodec} in ('h264','hevc') and (${t.target}='vrchat' or ${t.videoCodec}='h264')`),
]);
export const shareViewers = pgTable('share_viewers',{
 id:uuid('id').primaryKey().defaultRandom(),shareId:uuid('share_id').notNull().references(()=>playbackShares.id,{onDelete:'cascade'}),
 tokenHash:text('token_hash').notNull().unique(),host:boolean('host').notNull().default(false),
 readingSessionId:uuid('reading_session_id').references(()=>readingSessions.id,{onDelete:'set null'}),
 preparingUntil:timestamp('preparing_until',{withTimezone:true}),
  preparationToken:uuid('preparation_token'),
  fingerprint:text('fingerprint'),
  lastSeenAt:timestamp('last_seen_at',{withTimezone:true}),
  desiredBitrate:integer('desired_bitrate'),
  client:text('client').notNull().default('Browser'),
  endedAt:timestamp('ended_at',{withTimezone:true}),
 playbackId:uuid('playback_id').references(()=>playbackSessions.id,{onDelete:'set null'}),createdAt:createdAt(),
 /** Who opened it, as far as they say so. Someone signed in to this Coast is known by their account. */
 userId:uuid('user_id').references(()=>users.id,{onDelete:'set null'}),name:text('name'),picture:text('picture'),
 comingAt:timestamp('coming_at',{withTimezone:true}),hereAt:timestamp('here_at',{withTimezone:true}),
 /** The host took them out of the party, for good. */
 removedAt:timestamp('removed_at',{withTimezone:true}),
 /** What they thought of it, sent once. */
 stars:real('stars'),felt:text('felt'),words:text('words'),answeredAt:timestamp('answered_at',{withTimezone:true}),
},t=>[index('share_viewers_active_idx').on(t.lastSeenAt),uniqueIndex('share_viewers_fingerprint_idx').on(t.shareId,t.fingerprint)]);

/** Temporary dispatch leases fence encoder changes without serializing HLS resources. */
export const shareRequestLeases = pgTable('share_request_leases',{
 id:uuid('id').primaryKey(),
 viewerId:uuid('viewer_id').notNull().references(()=>shareViewers.id,{onDelete:'cascade'}),
 playbackId:uuid('playback_id').references(()=>playbackSessions.id,{onDelete:'cascade'}),
 readingId:uuid('reading_id').references(()=>readingSessions.id,{onDelete:'cascade'}),
 expiresAt:timestamp('expires_at',{withTimezone:true}).notNull(),
},t=>[index('share_request_leases_viewer_idx').on(t.viewerId,t.expiresAt),index('share_request_leases_playback_idx').on(t.playbackId,t.expiresAt),
 index('share_request_leases_reading_idx').on(t.readingId,t.expiresAt),check('share_request_leases_target_check',sql`(${t.playbackId} is not null)<>(${t.readingId} is not null)`)]);

export const contentRevisions = pgTable('content_revisions', {
  scope: text('scope').notNull(), domain: text('domain').notNull(),
  revision: bigint('revision', { mode: 'bigint' }).notNull(),
}, t => [primaryKey({columns:[t.scope,t.domain]})]);

// Transaction-local staging is deleted by the deferred commit trigger. It keeps
// shared revision locks out of long imports and applies them in one stable order.
export const contentRevisionChanges = pgTable('content_revision_changes', {
  transactionId: bigint('transaction_id',{mode:'bigint'}).primaryKey(),
  changes: jsonb('changes').$type<Record<string,boolean>>().notNull(),
});

/** Results outlive outbox retention and account deletion. */
export const benchmarkRuns = pgTable('benchmark_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(()=>users.id,{onDelete:'set null'}),
  actionId: uuid('action_id').references(()=>outboxActions.id,{onDelete:'set null'}),
  workloadVersion: text('workload_version').notNull(),
  state: text('state').$type<import('#lib/benchmarks/model.js').BenchmarkState>().notNull().default('queued'),
  createdAt: createdAt(), startedAt: timestamp('started_at',{withTimezone:true}),
  finishedAt: timestamp('finished_at',{withTimezone:true}),
  context: jsonb('context').$type<import('#lib/benchmarks/model.js').BenchmarkContext>(),
  measurements: jsonb('measurements').$type<import('#lib/benchmarks/model.js').BenchmarkMeasurements>(),
  comparisonKey: text('comparison_key'), errors: jsonb('errors').$type<string[]>().notNull().default([]),
}, t => [
  uniqueIndex('benchmark_one_active_idx').on(sql`(true)`).where(sql`${t.state} in ('queued','running')`),
  index('benchmark_history_idx').on(t.createdAt,t.id),
  index('benchmark_comparison_idx').on(t.comparisonKey,t.createdAt),
  index('benchmark_dataset_comparison_idx').on(t.comparisonKey,sql`(${t.context}->>'datasetFingerprint')`,t.createdAt),
  check('benchmark_state_check',sql`${t.state} in ('queued','running','completed','failed','cancelled')`),
]);

/** Shared title suggestions or generation-scoped personal provider suggestions. */
export const recommendationSets=pgTable('recommendation_sets',{
 id:uuid('id').primaryKey().defaultRandom(),
 instanceId:uuid('instance_id').notNull().references(()=>providerInstances.id,{onDelete:'cascade'}),
 key:text('key').notNull(),
 seedId:uuid('seed_id').references(()=>works.id,{onDelete:'cascade'}),
 connectionId:uuid('connection_id').references(()=>providerConnections.id,{onDelete:'cascade'}),
 accountGeneration:uuid('account_generation'),
 items:uuid('items').array().notNull().default(sql`'{}'::uuid[]`),
 updatedAt:updatedAt(),
},t=>[uniqueIndex('recommendation_sets_source_unique').on(t.instanceId,t.key),index('recommendation_sets_seed_idx').on(t.seedId),index('recommendation_sets_connection_idx').on(t.connectionId)]);

export const workFeatures=pgTable('work_features',{
 workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),provider:text('provider').notNull(),
 features:jsonb('features').$type<import('#lib/social/taste-profile.js').TasteFeatures>().notNull().default({}),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.workId,t.provider]}),index('work_features_lookup_idx').using('gin',t.features)]);
/** Everyone a movie or show names, one row for each role in each source. Database
 * triggers keep it in step with metadata_snapshots and work_features. */
export const screenCredits=pgTable('screen_credits',{
 /** The snapshot it comes from, or the title itself for its taste features. */
 originId:uuid('origin_id').notNull(),workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
 personId:bigint('person_id',{mode:'number'}).notNull(),role:text('role').$type<'Actor'|'Director'|'Creator'>().notNull(),
 name:text('name').notNull(),portrait:text('portrait'),
},t=>[primaryKey({columns:[t.originId,t.personId,t.role]}),index('screen_credits_work_idx').on(t.workId),index('screen_credits_person_idx').on(t.personId),
 index('screen_credits_name_idx').using('gin',sql`lower(${t.name}) gin_trgm_ops`)]);
/** The studio and network each snapshot names first, so no list by maker unpacks its metadata.
 * Empty when the snapshot names one without a name. Database triggers keep it in step. */
export const titleMakers=pgTable('title_makers',{
 snapshotId:uuid('snapshot_id').primaryKey().references(()=>metadataSnapshots.id,{onDelete:'cascade'}),
 workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),studio:text('studio'),network:text('network'),
},t=>[index('title_makers_work_idx').on(t.workId)]);
/** A verified provider parent is presentation metadata, never full-game ownership. */
export const gameVariants=pgTable('game_variants',{
 gameId:uuid('game_id').primaryKey().references(()=>games.id,{onDelete:'cascade'}),
 parentId:uuid('parent_id').notNull().references(()=>games.id,{onDelete:'cascade'}),provider:text('provider').notNull(),
 kind:text('kind').$type<'edition'|'port'|'playtest'>(),updatedAt:updatedAt(),
},t=>[index('game_variants_parent_idx').on(t.parentId),check('game_variants_kind_check',sql`${t.kind} in ('edition','port','playtest')`),check('game_variants_distinct_check',sql`${t.gameId}<>${t.parentId}`)]);
/** Shared public appinfo, separate from account ownership and personal progress. */
export const steamAppInfo=pgTable('steam_app_info',{
 appId:text('app_id').primaryKey(),name:text('name'),type:text('type'),parentAppId:text('parent_app_id'),
 observedAt:timestamp('observed_at',{withTimezone:true}).notNull().defaultNow(),
});
export const userTasteProfiles=pgTable('user_taste_profiles',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),medium:text('medium').notNull(),revision:text('revision').notNull(),
 profile:jsonb('profile').$type<import('#lib/social/taste-profile.js').SavedTasteProfile>().notNull(),
 scoring:jsonb('scoring').$type<import('#lib/social/taste-profile.js').TasteReference>(),shortlistRevision:text('shortlist_revision'),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.userId,t.medium]})]);
export const userTasteMatchModels=pgTable('user_taste_match_models',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),medium:text('medium').notNull(),fold:smallint('fold').notNull(),
 revision:text('revision').notNull(),model:jsonb('model').notNull(),evidence:jsonb('evidence').notNull(),
 publishedAt:timestamp('published_at',{withTimezone:true}).notNull().defaultNow(),
},t=>[primaryKey({columns:[t.userId,t.medium,t.fold]}),check('user_taste_match_models_fold',sql`${t.fold} between -1 and 4`)]);
export const userTasteMatchMembers=pgTable('user_taste_match_members',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),medium:text('medium').notNull(),
 root:uuid('root').notNull().references(()=>works.id,{onDelete:'cascade'}),fold:smallint('fold').notNull(),
},t=>[primaryKey({columns:[t.userId,t.root]}),check('user_taste_match_members_fold',sql`${t.fold} between 0 and 4`)]);
export const workTasteSynopses=pgTable('work_taste_synopses',{
 workId:uuid('work_id').primaryKey().references(()=>works.id,{onDelete:'cascade'}),
 model:text('model').notNull(),synopsisSha256:text('synopsis_sha256').notNull(),embedding:real('embedding').array().notNull(),
},t=>[check('work_taste_synopses_dimension',sql`cardinality(${t.embedding})=384`)]);
export const userTasteScores=pgTable('user_taste_scores',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
 score:real('score'),confidence:real('confidence').notNull(),revision:text('revision').notNull(),
 breakdown:jsonb('breakdown').$type<{returnTieBreak:number;trained:boolean}>().notNull(),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.userId,t.workId]}),index('user_taste_scores_rank_idx').on(t.userId,t.score,t.workId)]);

/** What someone says about their own taste: love, like, dislike or hate for a genre, a theme, a studio or a person. Only they see it. */
export const tasteStatements=pgTable('taste_statements',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),trait:text('trait').notNull(),name:text('name').notNull(),
 how:smallint('how').notNull(),/** Their ratings say otherwise, they were asked, and it is still true. */sure:boolean('sure').notNull().default(false),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.userId,t.trait]}),check('taste_statements_how',sql`${t.how} in (-2,-1,1,2)`)]);
/** A private answer on a title. Pinning continues to use tracking_state.favourite. */
export const titleTaste=pgTable('title_taste',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
 workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
 how:smallint('how').notNull(),updatedAt:updatedAt(),
},t=>[primaryKey({columns:[t.userId,t.workId]}),index('title_taste_work_idx').on(t.workId),
 check('title_taste_how',sql`${t.how} in (-2,-1,1,2)`)]);
/** Titles someone does not want suggested. */
export const notInterested=pgTable('not_interested',{
 userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),createdAt:createdAt(),
},t=>[primaryKey({columns:[t.userId,t.workId]}),index('not_interested_work_idx').on(t.workId)]);

export const serverStreamScans=pgTable('server_stream_scans',{
 instanceId:uuid('instance_id').primaryKey().references(()=>providerInstances.id,{onDelete:'cascade'}),
 connectionId:uuid('connection_id').references(()=>providerConnections.id,{onDelete:'set null'}),
 accountGeneration:uuid('account_generation').notNull(),checkedAt:timestamp('checked_at',{withTimezone:true}).notNull().defaultNow(),lastError:text('last_error'),
});
export const serverStreamSessions=pgTable('server_stream_sessions',{
 id:uuid('id').primaryKey().defaultRandom(),instanceId:uuid('instance_id').notNull().references(()=>providerInstances.id,{onDelete:'cascade'}),
 sessionId:text('session_id').notNull(),externalItemId:text('external_item_id').notNull(),snapshot:jsonb('snapshot').notNull(),
 firstSeenAt:timestamp('first_seen_at',{withTimezone:true}).notNull().defaultNow(),lastSeenAt:timestamp('last_seen_at',{withTimezone:true}).notNull().defaultNow(),endedAt:timestamp('ended_at',{withTimezone:true}),
},table=>[uniqueIndex('server_stream_sessions_active_unique').on(table.instanceId,table.sessionId).where(sql`${table.endedAt} is null`),index('server_stream_sessions_history_idx').on(table.lastSeenAt.desc(),table.id.desc())]);

// Optional local analytics. Actor and work foreign keys also erase derived contributions on deletion.
const analyticsTime = (name: string) => timestamp(name, { withTimezone: true });
const analyticsRanges = customType<{ data: string }>({ dataType: () => 'int4multirange' });
export const analyticsPeriods = pgTable('analytics_periods', {
  id: uuid('id').primaryKey().defaultRandom(), startedAt: analyticsTime('started_at').notNull().defaultNow(),
  endedAt: analyticsTime('ended_at'),
}, t => [uniqueIndex('analytics_one_active_period').on(sql`(true)`).where(sql`${t.endedAt} is null`)]);
export const analyticsEvents = pgTable('analytics_events', {
  id: uuid('id').primaryKey(), userId: uuid('user_id').references(() => users.id, {onDelete:'cascade'}),
  ownerId: uuid('owner_id').references(() => users.id, {onDelete:'cascade'}), shareId: uuid('share_id'), guestId: uuid('guest_id'),
  kind: text('kind').notNull(), occurredAt: analyticsTime('occurred_at').notNull(), receivedAt: analyticsTime('received_at').notNull().defaultNow(),
  workId: uuid('work_id').references(() => works.id, {onDelete:'cascade'}), mediaKey: text('media_key'),
  sessionId: uuid('session_id'), viewingId: uuid('viewing_id'), journeyId: uuid('journey_id'), parentId: uuid('parent_id'),
  surface: text('surface'), shelf: text('shelf'), position: integer('position'),
  query: text('query'), resultCount: integer('result_count'), resultState: text('result_state'), reason: text('reason'),
  activeSeconds: integer('active_seconds'), readingPage: integer('reading_page'), readingFraction: real('reading_fraction'), edition:text('edition'),
  processedAt: analyticsTime('processed_at'),
}, t => [index('analytics_events_actor_work_idx').on(t.userId,t.workId,t.occurredAt),
  index('analytics_events_parent_idx').on(t.parentId).where(sql`${t.parentId} is not null`),
  index('analytics_events_search_idx').on(t.userId,t.sessionId,t.occurredAt).where(sql`${t.kind}='search'`),
  index('analytics_events_kind_time_idx').on(t.kind,t.occurredAt),index('analytics_events_retention_idx').on(t.occurredAt),index('analytics_events_projection_idx').on(t.receivedAt,t.id).where(sql`${t.processedAt} is null`)]);
export const analyticsDaily = pgTable('analytics_daily', {
  requestId:uuid('request_id').references(()=>mediaRequests.id,{onDelete:'cascade'}),
  day: date('day').notNull(), userId: uuid('user_id').references(() => users.id, {onDelete:'cascade'}),
  ownerId: uuid('owner_id').references(() => users.id, {onDelete:'cascade'}), shareId: uuid('share_id'),
  workId: uuid('work_id').references(() => works.id, {onDelete:'cascade'}), actorKey: text('actor_key').notNull(),
  subjectKey: text('subject_key').notNull(), kind: text('kind').notNull(), surface: text('surface').notNull(),
  shelf: text('shelf').notNull(), evidence: text('evidence').notNull(), occurrences: integer('occurrences').notNull(), activeSeconds:integer('active_seconds').notNull().default(0),
}, t => [primaryKey({columns:[t.day,t.actorKey,t.subjectKey,t.kind,t.surface,t.shelf,t.evidence]}),
  index('analytics_daily_request_idx').on(t.requestId).where(sql`${t.requestId} is not null`),
  index('analytics_daily_actor_day_idx').on(t.userId,t.day),index('analytics_daily_work_day_idx').on(t.workId,t.day)]);
export const analyticsCoverage = pgTable('analytics_coverage', {
  userId: uuid('user_id').notNull().references(() => users.id, {onDelete:'cascade'}),
  workId: uuid('work_id').notNull().references(() => works.id, {onDelete:'cascade'}),
  day: date('day').notNull(), viewingId: uuid('viewing_id').notNull(), durationSeconds: integer('duration_seconds').notNull(),
  intervals: analyticsRanges('intervals').notNull(), edition:text('edition').notNull().default(''),
}, t=>[primaryKey({columns:[t.userId,t.workId,t.day,t.viewingId]}),index('analytics_coverage_work_idx').on(t.workId,t.day)]);
export const analyticsRequestHistory = pgTable('analytics_request_history', {
  id: uuid('id').primaryKey().defaultRandom(), requestId: uuid('request_id').notNull().references(()=>mediaRequests.id,{onDelete:'cascade'}),
  userId: uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  mediaId: uuid('media_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
  periodId: uuid('period_id').notNull().references(()=>analyticsPeriods.id), observedAt: analyticsTime('observed_at').notNull().defaultNow(),
  state: text('state').notNull(), initial: boolean('initial').notNull(), isPlayable: boolean('is_playable').notNull(),
  is4k: boolean('is_4k').notNull(), seasons: integer('seasons').array().notNull(),
  eligibleEpisodeIds:uuid('eligible_episode_ids').array().notNull(), playableEpisodeIds:uuid('playable_episode_ids').array().notNull(),
},t=>[index('analytics_request_timeline_idx').on(t.requestId,t.observedAt.desc()),index('analytics_request_cohort_idx').on(t.observedAt,t.userId)]);

// Small per-title invalidations are consumed by the analytics worker; summaries never scan the playback log on a page visit.
export const analyticsFactQueue = pgTable('analytics_fact_queue', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  queuedAt: analyticsTime('queued_at').notNull().defaultNow(),
}, t => [primaryKey({columns:[t.userId,t.workId]}), index('analytics_fact_queue_age_idx').on(t.queuedAt)]);
export const analyticsFacts = pgTable('analytics_facts', {
  kind: text('kind').notNull(), sourceId: uuid('source_id').notNull(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  workId: uuid('work_id').notNull().references(() => works.id, { onDelete: 'cascade' }),
  occurredAt: analyticsTime('occurred_at').notNull(), dateKnown: boolean('date_known').notNull(),
  provenance: text('provenance').notNull(), observed: boolean('observed').notNull(),
  seconds: integer('seconds'), repeated: boolean('repeated').notNull().default(false),
}, t => [primaryKey({columns:[t.kind,t.sourceId]}), index('analytics_facts_actor_idx').on(t.userId,t.occurredAt,t.workId),
  index('analytics_facts_work_idx').on(t.workId,t.occurredAt,t.userId), index('analytics_facts_period_idx').on(t.occurredAt),
  index('analytics_facts_session_retention_idx').on(t.occurredAt).where(sql`${t.kind} in ('read','video')`),
  index('analytics_facts_uptake_idx').on(t.userId,t.workId,t.occurredAt,t.observed)
    .where(sql`${t.dateKnown} and (${t.kind}='video' and ${t.seconds}>=120 or ${t.kind} in ('listen','read','game','watch'))`)]);

export const analyticsOpenings = pgTable('analytics_openings', {
  userId:uuid('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}),
  workId:uuid('work_id').notNull().references(()=>works.id,{onDelete:'cascade'}),
  day:date('day').notNull(), periodId:uuid('period_id').notNull().references(()=>analyticsPeriods.id),
  openedAt:analyticsTime('opened_at').notNull(), archivedObserved:boolean('archived_observed').notNull().default(false),
},t=>[primaryKey({columns:[t.day,t.userId,t.workId,t.periodId]}),index('analytics_openings_work_idx').on(t.workId,t.openedAt)]);

// Cached digests only. Source rows and provider receipts remain authoritative.
export const trackingHashes = pgTable('tracking_hashes', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  category: text('category').notNull(),
  level: text('level').notNull(),
  node: uuid('node').notNull(),
  parent: uuid('parent'),
  digest: text('digest'),
}, t => [
  primaryKey({columns:[t.userId,t.category,t.level,t.node]}),
  index('tracking_hash_children').on(t.userId,t.category,t.level,t.parent),
  index('tracking_hash_leaf').on(t.node).where(sql`${t.level} = 'leaf'`),
  index('tracking_hash_dirty').on(t.userId,t.category).where(sql`${t.digest} is null`),
]);

/** Something else than the group says, for one person, by right. With `until` it ends by itself. */
export const accessExceptions = pgTable('access_exceptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  right: text('right').notNull(),
  value: jsonb('value').notNull(),
  /** What they had before, for someone without a group to go back to. */
  back: jsonb('back'),
  until: timestamp('until', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
}, t => [
  uniqueIndex('access_exceptions_one_idx').on(t.userId, t.right),
  index('access_exceptions_due_idx').on(t.until).where(sql`${t.until} is not null`),
]);
/** What someone asked an admin for. Settled ones stay as the record of what was said. */
export const accessAsks = pgTable('access_asks', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  right: text('right').notNull(),
  value: jsonb('value').notNull(),
  why: text('why').notNull().default(''),
  createdAt: createdAt(),
  settledAt: timestamp('settled_at', { withTimezone: true }),
  settledBy: uuid('settled_by').references(() => users.id, { onDelete: 'set null' }),
  granted: boolean('granted'),
}, t => [
  index('access_asks_open_idx').on(t.createdAt).where(sql`${t.settledAt} is null`),
  uniqueIndex('access_asks_one_open_idx').on(t.userId, t.right).where(sql`${t.settledAt} is null`),
]);
/** An automation as it was set. One that came with Coast has a row only once something about it was changed. */
export const automations = pgTable('automations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  about: text('about'),
  on: boolean('on').notNull().default(false),
  how: text('how').$type<'try' | 'ask' | 'does'>().notNull().default('try'),
  locked: boolean('locked').notNull().default(false),
  steps: jsonb('steps').$type<unknown[]>().notNull(),
  skips: jsonb('skips').$type<{ people: string[]; titles: string[] }>().notNull().default({ people: [], titles: [] }),
  madeBy: uuid('made_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
/** One time an automation did something, would have, waits, or failed. The key keeps the same thing from starting twice. */
export const automationRuns = pgTable('automation_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  automationId: text('automation_id').notNull(),
  key: text('key').notNull().unique(),
  state: text('state').$type<'going' | 'waiting' | 'asking' | 'done' | 'would' | 'failed'>().notNull().default('going'),
  about: jsonb('about').$type<Record<string, unknown>>().notNull().default({}),
  atStep: text('at_step'),
  wakeAt: timestamp('wake_at', { withTimezone: true }),
  title: text('title').notNull().default(''),
  line: text('line').notNull().default(''),
  ways: text('ways').array().notNull().default([]),
  error: text('error'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, t => [
  index('automation_runs_of_idx').on(t.automationId, t.createdAt.desc()),
  index('automation_runs_wake_idx').on(t.wakeAt).where(sql`${t.state} in ('waiting','asking')`),
]);
/** A request Coast holds back before Seerr gets it. The request itself stays pending and is never removed by this. */
export const requestHolds = pgTable('request_holds', {
  requestId: uuid('request_id').primaryKey().references(() => mediaRequests.id, { onDelete: 'cascade' }),
  automationId: text('automation_id').notNull(),
  why: text('why').$type<'quota' | 'watch' | 'wait' | 'ask'>().notNull(),
  detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
  retryAt: timestamp('retry_at', { withTimezone: true }).notNull().defaultNow(),
  turn: timestamp('turn', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
  releasedAt: timestamp('released_at', { withTimezone: true }),
}, t => [
  index('request_holds_waiting_idx').on(t.retryAt).where(sql`${t.releasedAt} is null`),
]);
/** How someone stands with what they ask for: worked out once a day, or set by hand. */
export const accountStanding = pgTable('account_standing', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  level: text('level').$type<'good' | 'reduced' | 'low'>().notNull().default('good'),
  worked: text('worked').$type<'good' | 'reduced' | 'low'>(),
  watched: real('watched').notNull().default(0),
  of: integer('of').notNull().default(0),
  byHand: text('by_hand').$type<'good' | 'reduced' | 'low'>(),
  workedAt: timestamp('worked_at', { withTimezone: true }),
});
/** What Coast changed about how much someone may ask for in Seerr. No row: nothing. */
export const requestQuotas = pgTable('request_quotas', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  instanceId: uuid('instance_id').notNull().references(() => providerInstances.id, { onDelete: 'cascade' }),
  /** How it was before, to go back to. */
  usual: jsonb('usual').$type<Record<string, unknown>>(),
  byHand: boolean('by_hand').notNull().default(false),
  /** The last step an automation took, and why. */
  moved: jsonb('moved').$type<Record<string, unknown>>(),
  updatedAt: updatedAt(),
}, t => [primaryKey({ columns: [t.userId, t.instanceId] })]);
/** A world as Watch Order tells it, kept here so that no page waits for it. All of it can be fetched again. Its tables are from before it was called a world. */
export const worlds = pgTable('universes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  url: text('url'),
  position: integer('position').notNull().default(0),
  strands: jsonb('strands').$type<import('#lib/worlds/model.js').Strand[]>().notNull().default([]),
  orders: jsonb('orders').$type<import('#lib/worlds/model.js').Order[]>().notNull().default([]),
  routes: jsonb('routes').$type<import('#lib/worlds/model.js').Route[]>().notNull().default([]),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
});
/** What is in a world: a title, or one season of a show. */
export const worldEntries = pgTable('universe_entries', {
  worldId: text('universe_id').notNull().references(() => worlds.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  titleId: text('title_id').notNull(),
  season: integer('season'),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  kind: text('kind').notNull(),
  out: date('out'),
  weight: text('weight').$type<import('#lib/worlds/model.js').Entry['weight']>().notNull(),
  strand: text('strand').notNull(),
}, t => [
  primaryKey({ columns: [t.worldId, t.key] }),
  index('universe_entries_title_idx').on(t.titleId),
]);
/** Which title of ours one of Watch Order is. Without a number at TMDB or IMDb it is none. */
export const worldTitles = pgTable('universe_titles', {
  id: text('id').primaryKey(),
  mediaKind: text('media_kind').$type<'movie' | 'show'>(),
  tmdbId: text('tmdb_id'),
  imdbId: text('imdb_id'),
  runtimeMinutes: real('runtime_minutes'),
  episodes: jsonb('episodes').$type<Record<string, number>>().notNull().default({}),
  listing: jsonb('listing').$type<{ title: string; originalTitle?: string; overview?: string; posterPath?: string; releaseDate?: string }>().notNull(),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [index('universe_titles_tmdb_idx').on(t.tmdbId, t.mediaKind)]);

/**
 * A browser someone asked to be told in while Coast is closed. It belongs to the sign-in it was asked in, and goes with that. One browser can be here
 * for more than one profile of a home, and each only hears while they are the one it is open for.
 */
export const pushSubscriptions = pgTable('push_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: uuid('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  /** Where it is told, only to know it again. */
  endpointHash: text('endpoint_hash').notNull(),
  /** That address and the keys only this browser can read with, encrypted. */
  target: text('target').notNull(),
  /** When a page of theirs last asked what is new, on any device. All up to then was said there. */
  lookedAt: timestamp('looked_at', { withTimezone: true }).notNull().defaultNow(),
  failures: integer('failures').notNull().default(0),
  waitsUntil: timestamp('waits_until', { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('push_subscriptions_endpoint_user_unique').on(t.endpointHash, t.userId), index('push_subscriptions_user_idx').on(t.userId), index('push_subscriptions_session_idx').on(t.sessionId)]);

/**
 * What a browser was told of already, or what was not worth it: a notice, or a friendship someone asked for. `saidAt` is when that came, so the same
 * trouble that comes back is told again. The rows stay for as long as something can still be told.
 */
export const pushSends = pgTable('push_sends', {
  subscriptionId: uuid('subscription_id').notNull().references(() => pushSubscriptions.id, { onDelete: 'cascade' }),
  about: uuid('about').notNull(),
  saidAt: timestamp('said_at', { withTimezone: true }).notNull(),
}, (t) => [primaryKey({ columns: [t.subscriptionId, t.about, t.saidAt] })]);
