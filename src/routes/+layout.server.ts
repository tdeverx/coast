import { activeAnalyticsPeriod } from '#lib/analytics/policy.server.js';
import {resolveAction} from '#lib/actions.js';
import { getFeatureConfig, settingsFeaturePermissions } from '#lib/server/features.js';
import { getConfig } from '#lib/server/config.js';
import type { SettingsPreferencePolicy } from '#lib/settings/view-data.js';
import type { LayoutServerLoad } from './$types';
import { notificationToasts, notificationUnread } from '#lib/server/notifications/inbox.js';
import {incomingFriendRequests} from '#lib/social/service.server.js';
import { contentRevision } from '#lib/server/content-revision.server.js';
import { asksAnywhere } from '#lib/providers/seerr/connection.server.js';
import { activeShareExpiry } from '#lib/sharing/links.server.js';
import { looking } from '#lib/server/push/index.server.js';
export const load = (async ({ locals, depends,params,url }) => {
  depends('coast:session', 'coast:notifications', 'coast:social', 'coast:tracking', 'coast:planning', 'coast:clubs', 'coast:sharing', 'coast:home-profiles');
  const profilePicker=locals.home?.choosing===true;
  // Setup owns its sign-out form. Keep the signed-in shell and its API clients
  // inactive until the installation can accept ordinary authenticated requests.
  const user=profilePicker || locals.needsTmdb ? null : locals.user;
  // This page says what is new from here on, so nobody is woken for it.
  const [config,analyticsPeriod]=await Promise.all([getFeatureConfig(user?.id??null),activeAnalyticsPeriod(),user&&looking(user.id)]);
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
  // Whoever has no server to ask is not offered to. Only new Coast looks at it.
  const asks=userId&&config.features.newInterface&&config.features.requests ? asksAnywhere(userId) : undefined;
  const publication=userId&&config.experimentalCardTasteScores&&config.features.personalisation&&(!config.libraryOnly||config.homeParts?.taste)
    ? import('#lib/social/taste-cache.server.js').then(({cardTastePublication})=>cardTastePublication(userId)) : null;
  const [notifications,unreadNotifications,friendRequestCount,revision,activeShareUntil,tastePublication] = user && !user.access?.libraryOnly
    ? await Promise.all([notificationToasts(user,config.experimentalRichToasts),notificationUnread(user),config.features.social?incomingFriendRequests(user.id,config.features.newInterface):0,contentRevision(user.id,viewedUsername),regularUser?activeShareExpiry(regularUser):null,publication])
    : [membershipToasts,user?await notificationUnread(user):0,user&&config.homeParts?.friends?await incomingFriendRequests(user.id,true):0,user&&config.features.newInterface?await contentRevision(user.id):null,null,await publication] as const;
  return {
    analyticsEnabled: analyticsPeriod !== null,
    analyticsPeriod,
    action:resolveAction(url.searchParams,user?.settings.action,config),
    capabilities:config.features,
    asks:await asks,
    /** What the home of a managed profile gives it. Nobody else has these. */
    homeParts:config.homeParts,
    settingsPolicy,
    activeHomeProfile:!!locals.home?.profileId,
    canSwitchProfile: !!user && !!home && (!!home.profileId || config.features.homeProfiles),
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
    worlds: !!user && config.worlds && config.features.screen && !config.libraryOnly,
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
