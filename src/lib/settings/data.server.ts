import {listTaskCommands} from '#lib/server/queue/task-commands.server.js';
import {listShares} from '#lib/sharing/service.server.js';
import {listApiTokens} from '#lib/server/public-api/tokens.server.js';
import { settingsDefaults } from './view-data.js';
import { settingsSections, administratorSettings } from '#lib/settings/sections.js';
import { settingsCapability, settingsPage } from '#lib/settings/navigation.js';
import { getPendingConflicts } from '#lib/sync/conflicts.server.js';
import { error } from '@sveltejs/kit';
import { listUsers, type SessionUser } from '#lib/server/auth/index.js';
import { canViewAnalytics } from '#lib/analytics/access.js';
import { listProviderHealth, listProviders } from '#lib/providers/instances.server.js';
import { getConfig } from '#lib/server/config.js';
import { systemHealth, listDiagnostics } from '#lib/server/notifications/index.js';
import { listActions, listTaskActions } from '#lib/server/queue/index.js';
import { getSql, getDb } from '#lib/server/db/index.js';
import {
  mediaRequests,
  media,
  providerInstances,
  providerConnections,
  jellyfinCatalogueIssues,
  traktCatalogueIssues,
  users,
} from '#lib/server/db/schema.js';
import { and, eq, asc, desc } from 'drizzle-orm';
import { seerrAllows, SeerrPermission } from '#lib/providers/seerr/adapter.server.js';
import { getFeatureConfig, sharedProviderFeatures, settingsFeaturePermissions } from '#lib/server/features.js';
import { jobTimings } from '#lib/providers/job-timing.server.js';
import { listBenchmarks } from '#lib/benchmarks/service.server.js';

const recentRequestLimit = 30;

export async function loadSettingsData(user: SessionUser, requestedSection: string | undefined, url: URL) {
  const parameters = url.searchParams;
  const section = settingsSections.find(([id]) => id === (requestedSection ?? 'appearance'))?.[0];
  if (!section) error(404, 'Settings page not found.');
  const admin = administratorSettings.some(([id]) => id === section);
  if (admin && (user.role !== 'admin' || user.access?.libraryOnly))
    error(403, 'This page requires Coast admin access.');
  if (settingsCapability(section) === 'analyticsDashboard' && (!canViewAnalytics(user) || !(await getFeatureConfig(user.id)).features.analyticsDashboard))
    error(403, 'This dashboard is unavailable to your account.');
  const location = settingsPage(url);
  const showDemand = location.demand;
  const overview = section === 'admin' && !showDemand && !location.adminView;
  const showRequests = location.adminView === 'requests';
  const showFailedActions = location.adminView === 'failed';
  const config = await getConfig();
  const homeRequests=section==='features' && user.access?.libraryOnly ? (await getFeatureConfig(user.id)).homeRequestsGranted : false;
  const integrationAccess = section === 'integrations' ? await sharedProviderFeatures(config) : undefined;
  const reviewProvider = location.review === 'unmatched-trakt' ? 'trakt' :
    location.review === 'unmatched' ? 'jellyfin' : null;
  const unmatchedPage = Math.max(1, Math.min(10000, Math.trunc(Number(parameters.get('page'))) || 1));
  const issueTable = reviewProvider === 'trakt' ? traktCatalogueIssues : jellyfinCatalogueIssues;
  const unmatchedRows = reviewProvider ? await getDb().select({ server: providerInstances.name, item: issueTable })
    .from(issueTable).innerJoin(providerInstances, eq(providerInstances.id, issueTable.instanceId))
    .where(location.reviewSource ? eq(issueTable.instanceId, location.reviewSource) : undefined)
    .orderBy(desc(issueTable.updatedAt), asc(issueTable.instanceId), asc(issueTable.kind), asc(issueTable.externalId))
    .limit(51).offset((unmatchedPage - 1) * 50) : [];
  const usersTab: 'invites' | 'defaults' | 'users' = location.invitationView ?? 'users';
  const accounts=(section==='users'&&usersTab==='users'||section==='features-policy')
    ? await listUsers(user, location.member ? null : parameters.get('before'), location.member) : {items:[],next:null};
  const inviteAuthorities=section==='users'&&usersTab!=='users' ? await getSql()<{id:string;name:string}[]>`select i.id,i.name||' · Server API key' as name
    from provider_instances i where i.provider='jellyfin' and i.enabled and i.credentials is not null and i.settings ? 'managementKeyGeneration'
    union all
    select c.id,i.name||' · '||u.username||' (checks Jellyfin admin access on selection)' as name
    from provider_connections c join users u on u.id=c.user_id and u.role='admin' and not u.disabled
    join provider_instances i on i.id=c.instance_id and i.provider='jellyfin' and i.enabled
    where c.status='connected' and c.credentials is not null order by name,id limit 40` : [];
  const accountState=section==='account' && (location.accountView === 'security' || !location.accountView && user.access?.libraryOnly)
    || section==='connections' && !location.service
    ? getSql()<{hasLocalPassword:boolean;initialImports:boolean}[]>`select password_hash is not null as "hasLocalPassword",
      exists(select 1 from user_onboarding where user_id=users.id and completed_at is not null
        and (connection_id is not null or trakt_connection_id is not null)) as "initialImports"
      from users where id=${user.id}` : [];
  const adminRequests = showRequests ? Promise.all([
    getFeatureConfig(user.id),
    getDb()
      .select({
        request: mediaRequests,
        title: media.title,
        destination: providerInstances.name,
        username: users.username,
        connection: providerConnections.id,
        permissions: providerConnections.settings,
      })
      .from(mediaRequests)
      .innerJoin(media, eq(media.id, mediaRequests.mediaId))
      .innerJoin(providerInstances, eq(providerInstances.id, mediaRequests.instanceId))
      .innerJoin(users, eq(users.id, mediaRequests.userId))
      .leftJoin(providerConnections,and(eq(providerConnections.userId,user.id),eq(providerConnections.instanceId,mediaRequests.instanceId),eq(providerConnections.status,'connected')))
      .orderBy(desc(mediaRequests.createdAt), desc(mediaRequests.id))
      .limit(recentRequestLimit),
  ]).then(([access, rows]) => rows.map(({connection, permissions, ...row}) => ({...row, blocked:
    !access.features.requests || !access.features.screen ? 'Media requests are unavailable for this Coast account.' :
    !connection ? 'Connect your Seerr account to manage requests.' :
    !seerrAllows(Number(permissions?.seerrPermissions) || 0, SeerrPermission.MANAGE_REQUESTS) ? 'Requires Seerr Manage Requests permission.' :
    !row.request.externalId ? 'Waiting for Seerr to receive this request.' :
    row.request.state !== 'pending' ? 'This request has already been decided.' : null,
  }))) : [];
  // Count the same window shown on the Requests page without loading its joined rows.
  const overviewRequestCount = overview ? getSql()<{count: number}[]>`
    select count(*)::int as count
    from (select state from media_requests order by created_at desc, id desc limit ${recentRequestLimit}) recent
    where state = 'pending'
  `.then(([row]) => row.count) : 0;
  // Only start the bounded reads for this section. Their results are independent.
  const [providers, providerHealth, pendingRequests, health, tasteJob, jobTiming, taskCommands, actions, loggingAudit, metadataAudit, diagnostics, requests, [account]] = await Promise.all([
    ['connections', 'sync', 'jobs'].includes(section) || section === 'integrations' && !location.review
      ? listProviders(user.id, admin) : [],
    overview ? listProviderHealth(user.id) : [],
    overviewRequestCount,
    overview ? systemHealth(user) : null,
    section === 'jobs' ? import('#lib/social/taste-cache.server.js').then(module => module.tasteJob()) : null,
    section === 'jobs' ? jobTimings() : [],
    section === 'jobs' ? listTaskCommands(user) : {items:[], more:false},
    section === 'jobs' ? listTaskActions(user) : showFailedActions ? listActions(user) : [],
    section === 'activity' ? getSql()`SELECT previous_level AS previous, next_level AS next, created_at AS "createdAt" FROM diagnostic_setting_audit ORDER BY created_at DESC LIMIT 30` : [],
    section === 'activity' ? getSql()`SELECT id, message, created_at AS "createdAt" FROM diagnostics WHERE kind = 'metadata_override' ORDER BY created_at DESC LIMIT 30` : [],
    section === 'activity' ? listDiagnostics(user, 30) : [],
    adminRequests,
    accountState,
  ]);
  return {
    section,usersTab,accounts,inviteAuthorities,
    unmatchedCatalogue: reviewProvider ? { provider: reviewProvider, items: unmatchedRows.slice(0, 50), page: unmatchedPage, more: unmatchedRows.length > 50 } as const : null,
    featurePermissions: section === 'features' || section === 'notifications'
      ? settingsFeaturePermissions(config, user, homeRequests) : {},
    installationFeatureDefaults: section === 'users' || section === 'features-policy' ? config : null,
    benchmarks:section==='benchmarks'?await listBenchmarks(user,Number(parameters.get('page'))||1):null,
    backups: section === 'backups' ? await (await import('#lib/backups/service.server.js')).backupStatus(user) : null,
    playbackLinks:section==='playback-invitations'?await listShares(user):[],
    apiTokens:section==='api'?await listApiTokens(user):[],
    apiActivity: section === 'api' ? (await getSql()<{ tokens: number; webhooks: number }[]>`
      with active_tokens as (
        select id from api_tokens where user_id = ${user.id} and revoked_at is null and expires_at > now()
      )
      select (select count(*)::int from active_tokens) as tokens,
        (select count(*)::int from api_webhooks w join active_tokens t on t.id = w.token_id
          where w.user_id = ${user.id} and w.enabled) as webhooks
    `)[0] : null,
    hasLocalPassword:account?.hasLocalPassword??false,
    initialImports:account?.initialImports??false,
    conflicts: section === 'pending' ? await getPendingConflicts(user.id) : [],
    providers, providerHealth, pendingRequests,
    config: admin ? config : null,
    integrationMedia: {
      gaming: integrationAccess?.experimentalGaming ?? false,
      comics: integrationAccess?.experimentalComics ?? false,
    },
    allowNotificationSilencing: config.allowNotificationSilencing,
    defaults: settingsDefaults(user.settings, {
      subtitleLanguages: config.subtitleLanguages,
      subtitlesAlways: config.subtitleDefault === 'always',
    }),
    health,
    demandQuery: showDemand ? url.search : null,
    tasteJob, jobTiming, taskCommands, actions, loggingAudit, metadataAudit, diagnostics, requests,
  };
}
