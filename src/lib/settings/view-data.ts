import { collectionPreferences } from '#lib/collection/preferences.js';
import type { FeaturePermissions } from '#lib/features.js';
import type { UserSettings } from '#lib/server/db/schema.js';
import type { loadSettingsData } from './data.server.js';
import type { SettingsPage } from './navigation.js';

export type SettingsPreferencePolicy = {
  allowNotificationSilencing: boolean;
  subtitleLanguages: string[];
  subtitlesAlways: boolean;
  featurePermissions: FeaturePermissions;
};

export function settingsDefaults(settings: Pick<UserSettings, 'collection'>, policy: Pick<SettingsPreferencePolicy, 'subtitleLanguages' | 'subtitlesAlways'>) {
  return {
    features: {},
    collection: collectionPreferences(settings.collection),
    social: { audience: 'friends' as const, sections: {}, categories: {}, notifications: {} },
    syncConflictWinner: 'manual',
    clearPlaysOnUnwatch: false,
    skipSingleProfilePicker: true,
    shareDemand: true,
    listenThreshold: 50,
    fullWidth: true,
    liquidGlass: true,
    originalTitles: false,
    monochromeMissing: true,
    sanitizeOddReadingPages: true,
    region: 'GB',
    subtitleLanguages: policy.subtitleLanguages,
    subtitlesAlways: policy.subtitlesAlways,
    subtitlePrompt: false,
    preferOriginalAudio: true,
    autoplayNext: true,
    autoplayCountdownSeconds: 15,
    notificationLevel: null,
  };
}

export function settingsUsesLayout(location: SettingsPage, libraryOnly: boolean) {
  switch (location.section) {
    case undefined:
    case 'insights':
    case 'library-insights':
    case 'analytics-policy':
    case 'appearance':
    case 'seasonal-effects':
    case 'ui-reference':
    case 'features':
    case 'notifications':
    case 'language':
    case 'collection':
    case 'playback':
    case 'privacy':
    case 'accounts':
    case 'maintenance':
      return true;
    case 'account':
      // Security needs the current password status. The restricted account
      // landing page also checks whether initial imports can be resumed.
      return location.accountView !== 'security' && (!!location.accountView || !libraryOnly);
    case 'policies':
      return !location.policy;
    default:
      return false;
  }
}

export function layoutSettingsData(location: SettingsPage, settings: UserSettings, policy: SettingsPreferencePolicy): Awaited<ReturnType<typeof loadSettingsData>> {
  const section = location.section ?? 'appearance';
  return {
    section, usersTab: 'users',
    defaults: settingsDefaults(settings, policy),
    allowNotificationSilencing: policy.allowNotificationSilencing,
    featurePermissions: section === 'features' || section === 'notifications' ? policy.featurePermissions : {},
    config: null,
    accounts: { items: [], next: null }, presetServers: [],
    integrationMedia: { gaming: false, comics: false }, unmatchedCatalogue: null, providers: [],
    health: null, providerHealth: [], pendingRequests: 0, demandQuery: null, requests: [], conflicts: [],
    diagnostics: [], loggingAudit: [], metadataAudit: [],
    actions: [], tasteJob: null, jobTiming: [], taskCommands: { items: [], more: false },
    benchmarks: null, backups: null,
    playbackLinks: [], apiTokens: [], apiActivity: null,
    hasLocalPassword: false, initialImports: false,
  };
}
