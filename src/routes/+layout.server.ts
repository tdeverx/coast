import { activeAnalyticsPeriod } from '#lib/analytics/policy.server.js';
import {resolveAction} from '#lib/actions.js';
import { getFeatureConfig, settingsFeaturePermissions, settingsFeatures } from '#lib/server/features.js';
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
  // Setup owns its sign-out form. Keep the signed-in shell and its API clients
  // inactive until the installation can accept ordinary authenticated requests.
  const user=profilePicker || locals.needsTmdb ? null : locals.user;
  const [config,analyticsPeriod]=await Promise.all([getFeatureConfig(user?.id??null),activeAnalyticsPeriod()]);
  // Share only preference defaults and grant visibility with the signed-in UI.
  // getFeatureConfig already read this request's raw installation policies.
  const installation = user && await getConfig();
  const switches = user && installation && settingsFeatures(installation, user);
  const settingsPolicy: SettingsPreferencePolicy | undefined = user && installation && switches ? {
    allowNotificationSilencing: config.allowNotificationSilencing,
    subtitleLanguages: config.subtitleLanguages,
    subtitlesAlways: config.subtitleDefault === 'always',
    featurePermissions: settingsFeaturePermissions(installation, user, config.homeRequestsGranted, switches),
  } : undefined;
  const viewedUsername=params.username??url.searchParams.get('username');
  const regularUser=user?.role==='user'?user:null;
  const membershipToasts=user?.access?.libraryOnly ? await notificationToasts(user) : [];
  const userId=user?.id;
  const home = locals.home;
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
    user: user && { ...user, settings: {
      ...user.settings,
      ...(switches?.admin && { features: switches.choices }),
      ...(!config.features.cardLayouts && { cardLayouts: undefined }),
    } },
    contentRevision: revision,
    expiresAt: locals.expiresAt?.toISOString() ?? null,
    unreadNotifications,
    friendRequestCount,
    notifications,
  };
}) satisfies LayoutServerLoad;
