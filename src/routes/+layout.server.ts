import { activeAnalyticsPeriod } from '#lib/analytics/policy.server.js';
import {resolveAction} from '#lib/actions.js';
import { getFeatureConfig, settingsFeaturePermissions } from '#lib/server/features.js';
import { getConfig } from '#lib/server/config.js';
import type { SettingsPreferencePolicy } from '#lib/settings/view-data.js';
import type { LayoutServerLoad } from './$types';
import { notificationToasts, notificationUnread } from '#lib/server/notifications/inbox.js';
import {incomingFriendRequests} from '#lib/social/service.server.js';
import { contentRevision } from '#lib/server/content-revision.server.js';
import { activeShareExpiry } from '#lib/sharing/links.server.js';
export const load = (async ({ locals, depends,params,url }) => {
  depends('coast:session', 'coast:notifications', 'coast:social', 'coast:tracking', 'coast:planning', 'coast:sharing', 'coast:home-profiles');
  const profilePicker=locals.home?.choosing===true;
  const user=profilePicker ? null : locals.user;
  const [config,analyticsPeriod]=await Promise.all([getFeatureConfig(user?.id??null),activeAnalyticsPeriod()]);
  // Share only preference defaults and grant visibility with the signed-in UI.
  // getFeatureConfig already read this request's raw installation policies.
  const settingsPolicy: SettingsPreferencePolicy | undefined = user ? {
    allowNotificationSilencing: config.allowNotificationSilencing,
    subtitleLanguages: config.subtitleLanguages,
    subtitlesAlways: config.subtitleDefault === 'always',
    featurePermissions: settingsFeaturePermissions(await getConfig(), user, config.homeRequestsGranted),
  } : undefined;
  const viewedUsername=params.username??url.searchParams.get('username');
  const regularUser=user?.role==='user'?user:null;
  const membershipToasts=user?.access?.libraryOnly ? await notificationToasts(user) : [];
  const userId=user?.id;
  const home = locals.home;
  const switchableHome = user && home && config.features.homeProfiles && !home.profileId
    ? import('#lib/server/auth/home-profiles.server.js').then(({hasSwitchableHomeProfile}) => hasSwitchableHomeProfile(home.ownerId))
    : false;
  const publication=userId&&config.experimentalCardTasteScores&&config.features.personalisation&&!config.libraryOnly
    ? import('#lib/social/taste-cache.server.js').then(({cardTastePublication})=>cardTastePublication(userId)) : null;
  const [canSwitchProfile, viewerData] = await Promise.all([
    switchableHome,
    user && !user.access?.libraryOnly ? Promise.all([notificationToasts(user,config.experimentalRichToasts),notificationUnread(user),config.features.social?incomingFriendRequests(user.id):0,contentRevision(user.id,viewedUsername),regularUser?activeShareExpiry(regularUser):null,publication])
      : Promise.all([membershipToasts,user?notificationUnread(user):0,0,null,null,null] as const),
  ]);
  const [notifications,unreadNotifications,friendRequestCount,revision,activeShareUntil,tastePublication] = viewerData;
  return {
    analyticsEnabled: analyticsPeriod !== null,
    analyticsPeriod,
    action:resolveAction(url.searchParams,user?.settings.action,config),
    capabilities:config.features,
    settingsPolicy,
    activeHomeProfile:!!locals.home?.profileId,
    canSwitchProfile: !!user && (!!home?.profileId || canSwitchProfile),
    homeProfileName:locals.home?.name,
    homeProfileArtwork:locals.home?.artwork,
    linkedHomes:!!user && locals.linkedHomes === true,
    publicRead:config.siteAccess==='public-read-only',
    developerMode:user?.role==='admin'&&config.developerMode,
    featuredHeroIds:user?.role==='admin'?config.featuredHeroIds:undefined,
    publicProfiles:config.siteAccess==='public-profiles',
    experimentalMusic: config.experimentalMusic,
    experimentalGaming: config.experimentalGaming,
    experimentalBooks: config.experimentalBooks,
    experimentalComics: config.experimentalComics,
    experimentalParties: config.experimentalParties,
    experimentalRichToasts: config.experimentalRichToasts,
    experimentalCardTasteScores: config.experimentalCardTasteScores,
    tastePublication,
    experiments:{planning:config.experimentalPlanning},
    playbackSharing:!!user && config.features.sharing,
    activeShareUntil,
    allowVrchatHevc:config.allowVrchatHevc,
    user: user && !config.features.cardLayouts && user.settings.cardLayouts
      ? { ...user, settings: { ...user.settings, cardLayouts: undefined } }
      : user,
    contentRevision: revision,
    expiresAt: locals.expiresAt?.toISOString() ?? null,
    unreadNotifications,
    friendRequestCount,
    notifications,
  };
}) satisfies LayoutServerLoad;
