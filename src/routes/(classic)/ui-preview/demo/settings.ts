import { collectionPreferences } from '#lib/collection/preferences.js';
import { defaultBackupPolicy } from '#lib/backups/model.js';
import { featureDefinitions, featureValues } from '#lib/features.js';
import { quickAccessHome, settingsHome, settingsPage, settingsTarget } from '#lib/settings/navigation.js';
import type { CoastConfig } from '#lib/server/config.js';
import type { loadSettingsData } from '#lib/settings/data.server.js';
import { id, provider, today } from './fixtures.js';

const base = new URL('https://preview.invalid');
const config: CoastConfig = {
  featuredHeroIds: [], features: {cardLayouts:true}, developerMode:false, siteAccess:'private',
  experimentalMusic:true, experimentalGaming:true, experimentalBooks:true, experimentalComics:true,
  experimentalParties:true, experimentalPlanning:true, experimentalRichToasts:true, experimentalCardTasteScores:true,
  allowPlaybackSharing:true, allowVrchatHevc:false, vrchatViewerIdleMinutes:30,
  registrationMode:'invite', registrationProvider:'jellyfin',
  diagnosticLevel:'info', diagnosticMaxSizeMiB:256, diagnosticMaxAgeDays:7, sessionLifetimeDays:30,
  allowArbitraryServers:false, serverAllowlist:[], allowedProviderPorts:[80,443,8096,5055],
  playbackDelivery:'direct-and-relay', allowTranscoding:true, maxBitrateMbps:120,
  cacheTmdbArtwork:true, cacheServerArtwork:true, metadataSource:'local-preferred',
  notificationLevel:'normal', allowNotificationSilencing:true,
  subtitleDefault:'preferred', subtitleLanguages:['en'], enableTrakt:true, enableRequests:true,
  adminAreas:{people:'change',requests:'change',automations:'change',services:'change',server:'change'}, adminsMakeAdmins:false, automationsPaused:'',
};
const settings = { profile:{displayName:'Alex'}, featurePermissions:{homeProfiles:true,analyticsDashboard:true} };
const user = { id, username:'alex', email:null, role:'admin' as const, settings };
const capabilities = featureValues(config,{homeProfiles:true,analyticsDashboard:true},settings.featurePermissions);
const connection = {
  id, username:'alex', accountGeneration:id, status:'connected' as const,
  settings:{
    importOwned:undefined,importPlaytime:undefined,importAchievements:undefined,historyApproved:false,reconcileTracking:undefined,
    collectionProjection:undefined,collectionProjectionVersion:undefined,importPlayback:true,liveRead:true,sync:undefined,
  },
  updatedAt:new Date(today),
};
const providers: Awaited<ReturnType<typeof loadSettingsData>>['providers'] = [
  {...provider,provider:'jellyfin',configured:true,libraryScan:undefined,companion:undefined,connection,accounts:[{id,username:'alex',role:'admin'}]},
];

export function settingsPreviewHref(scenario: string) {
  if (scenario==='quick-access') return quickAccessHome;
  if (scenario==='personal') return settingsHome;
  if (scenario==='administrator') return settingsHome;
  if (scenario==='invitations' || scenario==='invitation-defaults')
    return '/settings/users?view='+(scenario==='invitations'?'invites':'defaults');
  if (scenario==='unmatched-jellyfin' || scenario==='unmatched-trakt')
    return '/settings/integrations?view='+(scenario==='unmatched-trakt'?'unmatched-trakt':'unmatched');
  return '/settings/'+scenario;
}

export function settingsPreviewData(href: string) {
  const target = settingsTarget(href,base);
  const url = new URL(href,base);
  const params = url.searchParams;
  const section = target?.section ?? 'appearance';
  const usersTab = params.get('view')==='invites' ? 'invites' : params.get('view')==='defaults' ? 'defaults' : 'users';
  const issueView = params.get('view');
  const data: Awaited<ReturnType<typeof loadSettingsData>> = {
    section, usersTab, presetServers:[{id,name:provider.name,authorityId:id}],
    accounts:{items:[{...user,disabled:false,expired:false,hasLocalPassword:true,libraryOnly:false,createdAt:new Date(today)}],next:null},
    unmatchedCatalogue: issueView==='unmatched' || issueView==='unmatched-trakt'
      ? {provider:issueView==='unmatched'?'jellyfin':'trakt',items:[],page:1,more:false} : null,
    featurePermissions:Object.fromEntries(featureDefinitions.map(([key])=>[key,true])),
    benchmarks:{runs:[],total:0,page:1,pages:1,activeId:null},
    backups:{available:true,policy:defaultBackupPolicy,state:'idle',attemptedAt:null,error:null,latest:null},
    playbackLinks:[], apiTokens:[], apiActivity:{tokens:0,webhooks:0},
    hasLocalPassword:true, initialImports:false, conflicts:[],
    providers, config, integrationMedia:{gaming:true,comics:true}, allowNotificationSilencing:true,
    defaults:{
      features:{}, collection:collectionPreferences(), social:{audience:'friends',sections:{},categories:{},notifications:{}},
      syncConflictWinner:'manual', clearPlaysOnUnwatch:false, skipSingleProfilePicker:true, shareDemand:true, listenThreshold:50,
      fullWidth:true, liquidGlass:true, originalTitles:false, monochromeMissing:true, sanitizeOddReadingPages:true,
      region:'GB', subtitleLanguages:['en'], subtitlesAlways:false, subtitlePrompt:false, preferOriginalAudio:true, autoplayNext:true, autoplayCountdownSeconds:15, notificationLevel:null,
    },
    health:{database:{status:'healthy',latencyMs:2},actions:[],connections:[],uptimeSeconds:3600,telemetry:false},
    demandQuery: settingsPage(url).demand ? url.search : null,
    tasteJob:null,jobTiming:[],taskCommands:{items:[],more:false},actions:[],
    loggingAudit:[],metadataAudit:[],diagnostics:[],requests:[],
    providerHealth:providers.map(({id,name,configured}) => ({id,name,configured})),pendingRequests:0,
  };
  return {
    ...data,user,capabilities,experimentalMusic:true,experimentalGaming:true,experimentalBooks:true,experimentalComics:true,
  };
}
