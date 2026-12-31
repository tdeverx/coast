import { defaultAdminFeatures, serverRights, type AdminFeatures, type ServerFeature, type ServerFeatures } from './auth/rights';

/** Finite product choices. Permissions, privacy, provider readiness and schedules remain separate. */
export const featureDefinitions = [
  ['screen', 'Films & TV', 'Browse and track films and shows.'],
  ['music', 'Music', 'Browse albums, track listens and play connected music.'],
  ['game', 'Gaming', 'Discover games and import playtime and achievements.'],
  ['book', 'Books', 'Discover books and track your reading.'],
  ['comic', 'Comics', 'Discover comics and track your reading.'],
  ['personalisation', 'Personalisation', 'Use your activity to build taste profiles and recommendations.'],
  ['cardLayouts', 'Media card layouts', 'Personalise the artwork, badges, text and controls on your media cards.'],
  ['social', 'Social', 'Use Friends, shared activity, reactions and recommendations. Public profiles keep their own privacy settings.'],
  ['presence', 'Presence & live activity', 'Observe and report your optional online and playing status. Administrator stream inspection is separate.'],
  ['playback', 'Playback', 'Play video and audio in Coast. Manual tracking remains available.'],
  ['reader', 'File reader', 'Open supported book and comic files. Manual reading progress remains available.'],
  ['parties', 'Parties', 'Join friends for synchronized playback or reading. Requires Social.'],
  ['planning', 'Planning & Upcoming', 'Plan media and receive reminders.'],
  ['sharing', 'Playback sharing', 'Create stream links when your administrator has granted permission.'],
  ['requests', 'Media requests', 'Request new media from connected services.'],
  ['richToasts', 'Rich notifications', 'Show artwork and glass in on-screen notifications.'],
  ['cardTasteScores', 'Taste matches on cards', 'Show personal match scores on media cards. Requires Personalisation.'],
  ['homeProfiles', 'Home profiles', 'Manage profiles that belong to your Coast home.'],
  ['browseSidebar', 'Browse sidebar', 'Open a left-hand drawer for mediums, pages and shortcuts.'],
  ['rowReflections', 'Artwork reflections', 'Reflect card artwork in the glass of media row selectors.'],
  ['analyticsDashboard', 'Analytics dashboard', 'Show activity widgets in Settings and Admin. Collection is managed separately.'],
  ['newInterface', 'New interface', 'Use the new Coast. Pages arrive in it one at a time, and /classic brings this one back.'],
  ['api', 'Application API', 'Allow scoped application tokens and webhook delivery.'],
] as const;
export type Feature = typeof featureDefinitions[number][0];
/** Features with routes that keep the managed home's library boundary in force. */
export const homeProfileFeatures = ['screen','playback','cardLayouts','requests'] as const satisfies readonly Feature[];
/** What the owner of a home gives a managed profile in the new interface, one by one. All of it stays within what the profile may see. */
export const homeParts = ['later','ratings','lists','trailers','taste','friends','discover','music','reading'] as const;
export type HomePart = typeof homeParts[number];
export type HomeParts = Record<HomePart, boolean>;
/** These are off until the owner turns them on. */
const startsOff: readonly HomePart[] = ['discover','music','reading'];
/** What each of these switches lets a profile use, as far as the owner has it. The age limit doesn't hold songs, books and comics back. */
export const homePartFeatures = { music: ['music'], reading: ['book','comic','reader'] } as const satisfies Partial<Record<HomePart, readonly Feature[]>>;
export const homePartsOf = (said?: Partial<HomeParts> | null) => Object.fromEntries(homeParts.map(part => [part, said?.[part] ?? !startsOff.includes(part)])) as HomeParts;
export type PersonalFeature = Feature;
export type FeaturePermissions = Partial<Record<Feature, boolean>>;
export type FeatureChoices = Partial<Record<PersonalFeature, boolean>>;
export const administratorFeatures = ['screen','personalisation','cardLayouts','social','presence','playback','reader','api'] as const satisfies readonly Feature[];
export type AdministratorFeature = typeof administratorFeatures[number];
const isPolicy = (key: Feature): key is AdministratorFeature => administratorFeatures.includes(key as AdministratorFeature);
export type FeaturePolicy = Partial<Record<AdministratorFeature, boolean>>;
export function featurePolicyEnabled(policy: FeaturePolicy | undefined, key: AdministratorFeature) {
  return key === 'cardLayouts' ? policy?.[key] === true : policy?.[key] !== false;
}
export type FeatureValues = Record<Feature, boolean>;
export type FeatureConfiguration = {
  adminFeatures?: AdminFeatures;
  features?: FeaturePolicy;
  experimentalMusic: boolean; experimentalGaming: boolean;
  experimentalBooks: boolean; experimentalComics: boolean;
  experimentalParties: boolean; experimentalPlanning: boolean;
  experimentalRichToasts?: boolean; experimentalCardTasteScores?: boolean;
  allowPlaybackSharing: boolean; enableRequests: boolean;
  /** Everyone may have profiles in their home. Each still turns them on. */
  homeProfiles?: boolean;
};
const experimentFields = {
  music: 'experimentalMusic', game: 'experimentalGaming', book: 'experimentalBooks', comic: 'experimentalComics',
  parties: 'experimentalParties', planning: 'experimentalPlanning',
  richToasts: 'experimentalRichToasts', cardTasteScores: 'experimentalCardTasteScores',
} as const;
const optInExperiments = new Set<Feature>(['homeProfiles', 'browseSidebar', 'rowReflections', 'analyticsDashboard', 'newInterface']);
export const experimentalFeatures = [...Object.keys(experimentFields), ...optInExperiments] as readonly Feature[];

/** The owner's choice for admins overlays the account's grants. Leaving
 * a right to the server keeps both personal grants and personal refusals. */
export function accountPermissions(config: FeatureConfiguration,
  user: { role?: string; owner?: boolean; access?: { libraryOnly?: boolean } },
  personal: FeaturePermissions | null = {}): FeaturePermissions {
  if (user.role !== 'admin' || user.access?.libraryOnly) return personal ?? {};
  const shared = user.owner ? { newInterface: true } : config.adminFeatures ?? defaultAdminFeatures;
  return { ...personal, ...shared };
}

export function featurePreferenceEnabled(key: Feature, choices?: FeatureChoices) {
  return choices?.[key] ?? !optInExperiments.has(key);
}

export function featureGranted(config: FeatureConfiguration, key: Feature, permissions?: FeaturePermissions, legacySharing = true) {
  if (permissions?.[key] !== undefined) return permissions[key];
  if (key === 'homeProfiles') return config.homeProfiles === true;
  if (optInExperiments.has(key)) return false;
  const experiment = experimentFields[key as keyof typeof experimentFields];
  if (experiment) return config[experiment] === true;
  if (key === 'sharing') return config.allowPlaybackSharing && legacySharing;
  if (key === 'requests') return config.enableRequests;
  return featurePolicyEnabled(config.features, key as AdministratorFeature);
}

/** What the server gives whoever has no other answer of their own or from their group. */
export const everyoneGets = (config: FeatureConfiguration) => Object.fromEntries(serverRights.map(({ id }) => [id, featureGranted(config, id)])) as ServerFeatures;
/** The settings that make it so. */
export function everyoneSettings(changes: Partial<ServerFeatures>) {
  const patch: Partial<Record<typeof experimentFields[keyof typeof experimentFields] | 'allowPlaybackSharing' | 'enableRequests' | 'homeProfiles', boolean>> & { features?: FeaturePolicy } = {};
  for (const [key, on] of Object.entries(changes) as [ServerFeature, boolean][]) {
    if (key === 'sharing') patch.allowPlaybackSharing = on;
    else if (key === 'requests') patch.enableRequests = on;
    else if (key === 'homeProfiles') patch.homeProfiles = on;
    else if (isPolicy(key)) patch.features = { ...patch.features, [key]: on };
    else patch[experimentFields[key]] = on;
  }
  return patch;
}

export type FeatureDecision = { enabled: boolean; reason: 'administrator' | 'experiment' | 'personal' | 'social' | 'playback' | 'personalisation' | null };
export function resolveFeatures(config: FeatureConfiguration, choices: FeatureChoices = {}, permissions?: FeaturePermissions, legacySharing = true): Record<Feature, FeatureDecision> {
  const decisions = Object.fromEntries(featureDefinitions.map(([key]) => {
    const granted = featureGranted(config, key, permissions, legacySharing);
    const reason = !granted ? (experimentalFeatures.includes(key) ? 'experiment' : 'administrator')
      : !featurePreferenceEnabled(key, choices) ? 'personal' : null;
    return [key, {enabled: reason === null, reason}];
  })) as Record<Feature, FeatureDecision>;
  for (const key of ['presence','parties'] as const) if (decisions[key].enabled && !decisions.social.enabled) decisions[key] = {enabled:false, reason:'social'};
  if (decisions.sharing.enabled && !decisions.playback.enabled) decisions.sharing = {enabled:false, reason:'playback'};
  if (decisions.cardTasteScores.enabled && !decisions.personalisation.enabled) decisions.cardTasteScores = {enabled:false, reason:'personalisation'};
  return decisions;
}
export function featureValues(config: FeatureConfiguration, choices?: FeatureChoices, permissions?: FeaturePermissions, legacySharing?: boolean): FeatureValues {
  return Object.fromEntries(Object.entries(resolveFeatures(config, choices, permissions, legacySharing)).map(([key, value]) => [key, value.enabled])) as FeatureValues;
}

export function hasWithdrawnFeatures(previous:FeatureValues,next:FeatureValues) {
  // Home profiles retires its own sessions when access changes.
  return featureDefinitions.some(([key])=>!['cardLayouts','homeProfiles','richToasts','cardTasteScores','browseSidebar','rowReflections','analyticsDashboard','newInterface'].includes(key)&&previous[key]&&!next[key]);
}
