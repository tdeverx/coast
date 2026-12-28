/** Shared labels, navigation order and access classification for settings. */
export const personalSettings = [
  ['insights', 'Your activity'],
  ['language', 'Language & region'],
  ['features', 'Features'],
  ['appearance', 'Appearance'],
  ['seasonal-effects', 'Seasonal effects'],
  ['playback', 'Playback & reading'],
  ['playback-invitations', 'Playback invitations'],
  ['collection', 'Collection'],
  ['personalise', 'Personalise'],
  ['privacy','Privacy & social'],
  ['notifications', 'Notifications'],
  ['account', 'Account'],
  ['api', 'API access'],
  ['connections', 'Connections'],
  ['sync', 'Sync & history'],
  ['pending', 'Sync conflicts'],
] as const;
export const administratorSettings = [
  ['library-insights', 'Library analytics'],
  ['analytics-policy', 'Analytics collection'],
  ['admin', 'Overview'],
  ['maintenance', 'Maintenance'],
  ['integrations', 'Integrations'],
  ['jobs', 'Jobs & schedules'],
  ['benchmarks', 'Benchmarking'],
  ['backups', 'Backups'],
  ['policies', 'Policies'],
  ['activity', 'Activity & diagnostics'],
  ['developer', 'Developer tools'],
  ['ui-reference', 'UI reference'],
] as const;
export type SettingsSection = (typeof personalSettings | typeof administratorSettings)[number][0];
/** The settings loader still has a branch for the removed Members section, so only its type names 'users'. */
export const settingsSections: readonly (readonly [SettingsSection | 'users', string])[] = [...personalSettings, ...administratorSettings];
export const settingsTitles: Record<string, string> = Object.fromEntries(settingsSections);

export const preferenceFields = {
  account: ['skipSingleProfilePicker'],
  features: ['features'],
  collection: ['collection'],
  privacy: ['social', 'shareDemand'],
  notifications: ['notificationLevel', 'socialNotifications', 'features'],
  appearance: ['fullWidth', 'liquidGlass', 'monochromeMissing'],
  'seasonal-effects': ['seasonalEffects'],
  language: ['originalTitles', 'region'],
  playback: ['autoplayNext', 'autoplayCountdownSeconds', 'listenThreshold', 'preferOriginalAudio', 'subtitlesAlways', 'subtitleLanguages', 'subtitlePrompt', 'sanitizeOddReadingPages'],
  sync: ['syncConflictWinner', 'clearPlaysOnUnwatch'],
} as const;

export const policyPages = {
  access: { label: 'Access & registration', icon: 'shield',
    fields: ['siteAccess', 'registrationMode', 'registrationProvider', 'sessionLifetimeDays'] },
  playback: { label: 'Playback & sharing', icon: 'play',
    fields: ['playbackDelivery', 'maxBitrateMbps', 'allowTranscoding', 'allowVrchatHevc',
      'vrchatViewerIdleMinutes', 'subtitleDefault', 'subtitleLanguages'] },
  library: { label: 'Metadata & artwork', icon: 'library',
    fields: ['metadataSource', 'universes', 'cacheTmdbArtwork', 'cacheServerArtwork', 'artworkCopiesGiB'] },
  network: { label: 'Network & sync', icon: 'server',
    fields: ['enableTrakt', 'allowedProviderPorts', 'serverAllowlist'] },
  installation: { label: 'Notification defaults', icon: 'bell',
    fields: ['notificationLevel', 'allowNotificationSilencing'] },
} as const;

export const libraryOnlySettings = [
  'account', 'appearance', 'seasonal-effects', 'features', 'language', 'notifications', 'playback', 'privacy',
] as const satisfies readonly SettingsSection[];

export function selectSettings<T extends object>(settings: T, keys: readonly string[]) {
  return Object.fromEntries(keys.map((key) => [key, settings[key as keyof T]]));
}
