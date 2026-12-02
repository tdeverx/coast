import { canViewAnalytics } from '#lib/analytics/access.js';
import { administratorSettings, libraryOnlySettings, policyPages, settingsSections, settingsTitles, type SettingsSection } from './sections.js';

export const settingsHome = '/settings';
export const quickAccessHome = '/settings?area=quick';
export const personaliseSettings = '/settings/personalise';

function settingsSection(pathname: string) {
  return settingsSections.find(([id]) => pathname === `/settings/${id}`)?.[0];
}

function administratorSection(section: SettingsSection | undefined) {
  return administratorSettings.some(([id]) => id === section);
}

export function settingsTarget(href: string, base: Pick<URL, 'href' | 'origin'>) {
  let url: URL;
  try { url = new URL(href, base.href); } catch { return null; }
  if (url.origin !== base.origin || url.username || url.password || url.href.length > 2048) return null;
  if (url.pathname === '/personalise' && !url.search && !url.hash) url.pathname = personaliseSettings;
  if (url.pathname === settingsHome && url.searchParams.get('area') === 'admin') url.searchParams.delete('area');
  const owner = url.searchParams.get('owner');
  const profiles: {owner?:string} | undefined = url.pathname === '/home-profiles'
    ? owner && /^[a-f0-9-]{36}$/i.test(owner) ? {owner} : !owner && url.searchParams.get('manage') === '1' ? {} : undefined
    : undefined;
  const section = settingsSection(url.pathname);
  if (!profiles && !section && url.pathname !== settingsHome) return null;
  return {
    kind: 'settings' as const,
    href: url.pathname + url.search + url.hash,
    profiles,
    admin: !!profiles?.owner || administratorSection(section),
    section,
  };
}

export function settingsCapability(section: SettingsSection | undefined) {
  if (section === 'insights' || section === 'library-insights') return 'analyticsDashboard';
  if (section === 'personalise') return 'cardLayouts';
}

export function settingsTargetAllowed(target: NonNullable<ReturnType<typeof settingsTarget>>, viewer: {
  role: string; access?: { libraryOnly?: boolean };
}, capabilities?: { cardLayouts?: boolean; analyticsDashboard?: boolean }) {
  if (target.admin && (viewer.role !== 'admin' || viewer.access?.libraryOnly) || target.profiles && viewer.access?.libraryOnly) return false;
  const capability = settingsCapability(target.section);
  if (capability === 'analyticsDashboard') return canViewAnalytics(viewer) && capabilities?.analyticsDashboard === true;
  if (capability === 'cardLayouts') return capabilities?.cardLayouts === true;
  return !viewer.access?.libraryOnly || !target.section || libraryOnlySettings.some(section => section === target.section);
}

type PolicyPage = keyof typeof policyPages;
const policyAnchors: Partial<Record<string, PolicyPage>> = {
  access: 'access', sessions: 'access', 'playback-policy': 'playback', metadata: 'library',
  network: 'network', notifications: 'installation',
};
const sectionParents: Partial<Record<SettingsSection, string>> = {
  'analytics-policy': '/settings/policies',
  api: '/settings/account?view=advanced',
  'playback-invitations': '/settings/playback',
  pending: '/settings/sync', sync: '/settings/connections', personalise: '/settings/appearance',
  users: '/settings/accounts', 'features-policy': '/settings/accounts',
  jobs: '/settings/maintenance', backups: '/settings/maintenance', activity: '/settings/maintenance',
  benchmarks: '/settings/maintenance', developer: '/settings/maintenance',
};

export const accountPages = {
  profile: { label: 'Profile details', icon: 'user' },
  security: { label: 'Security', icon: 'key' },
  invites: { label: 'Invite someone', icon: 'ticket' },
  advanced: { label: 'Advanced', icon: 'sliders' },
  about: { label: 'About Coast', icon: 'info' },
} as const;

export const memberPages = {
  identity: { label: 'Account details & limits', icon: 'user' },
  access: { label: 'Libraries & access', icon: 'library' },
  sessions: { label: 'Membership & sessions', icon: 'clock' },
  invites: { label: 'Invite permissions', icon: 'ticket' },
  features: { label: 'Feature permissions', icon: 'shield' },
} as const;

export type MemberPage = keyof typeof memberPages;

export const adminOverviewPages = {
  requests: { label: 'Requests needing attention', icon: 'request' },
  failed: { label: 'Failed actions', icon: 'retry' },
  announcements: { label: 'Announcements', icon: 'bell' },
} as const;

export function settingsInstanceId(value: string | null) {
  return value && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value) ? value : undefined;
}

export const connectionPageHref = (id: string) => `/settings/connections?service=${encodeURIComponent(id)}`;
export const integrationPageHref = (id: string) => `/settings/integrations?integration=${encodeURIComponent(id)}`;
export function catalogueReviewHref(provider: 'jellyfin' | 'trakt', source?: string, page?: number) {
  const query = new URLSearchParams({view: provider === 'trakt' ? 'unmatched-trakt' : 'unmatched'});
  if (source) query.set('source', source);
  if (page && page > 1) query.set('page', String(page));
  return `/settings/integrations?${query}`;
}

export function memberPageHref(id: string, view?: MemberPage, before?: string | null, fromFeatures?: boolean) {
  const query = new URLSearchParams({member: id});
  if (view) query.set('view', view);
  if (before) query.set('before', before);
  if (fromFeatures) query.set('from', 'features');
  return `/settings/users?${query}`;
}

function definedView<T extends Record<string, unknown>>(pages: T, view: string | null): (keyof T & string) | undefined {
  return view && Object.hasOwn(pages, view) ? view as keyof T & string : undefined;
}

export function settingsPage(url: URL) {
  const section = settingsSection(url.pathname);
  const admin = administratorSection(section);
  const quick = url.pathname === settingsHome && url.searchParams.get('area') === 'quick';
  const home = settingsHome;
  if (!section) return {
    key: quick ? quickAccessHome : home, title: quick ? 'Quick access' : 'Settings',
    depth: quick ? -1 : 0, admin, quick, home,
  };

  const view = url.searchParams.get('view');
  const hash = url.hash.slice(1);
  const policy = section === 'policies'
    ? definedView(policyPages, view) ?? (Object.hasOwn(policyAnchors, hash) ? policyAnchors[hash] : undefined)
    : undefined;
  const accountView = section === 'account' ? definedView(accountPages, view) : undefined;
  const adminView = section === 'admin' ? definedView(adminOverviewPages, view) : undefined;
  const service = section === 'connections' ? settingsInstanceId(url.searchParams.get('service')) : undefined;
  const integrationId = url.searchParams.get('integration');
  const integration = section === 'integrations'
    ? integrationId === 'new' ? 'new' : settingsInstanceId(integrationId)
    : undefined;
  const review = section === 'integrations' && !integration
    ? view === 'unmatched' || view === 'unmatched-trakt' || view === 'catalogue-review' ? view : undefined
    : undefined;
  const reviewSource = review === 'unmatched' || review === 'unmatched-trakt'
    ? settingsInstanceId(url.searchParams.get('source')) : undefined;
  const member = section === 'users' ? settingsInstanceId(url.searchParams.get('member')) : undefined;
  const memberView = member ? definedView(memberPages, view) : undefined;
  const invitationView: 'invites' | 'defaults' | undefined =
    section === 'users' && !member && (view === 'invites' || view === 'defaults') ? view : undefined;
  const demand = section === 'admin' && !adminView && ['demand', 'page', 'userId', 'itemsPage'].some(key => url.searchParams.has(key));

  let parent = sectionParents[section] ?? home;
  let key: string = url.pathname;
  let title = settingsTitles[section];
  if (policy || accountView || adminView) {
    const current = policy ?? accountView ?? adminView;
    parent = url.pathname;
    key = `${parent}?view=${current}`;
    if (policy) title = policyPages[policy].label;
    else if (accountView) title = accountPages[accountView].label;
    else if (adminView) title = adminOverviewPages[adminView].label;
  } else if (service) {
    parent = url.pathname;
    key = connectionPageHref(service);
    title = 'Connection';
  } else if (integration) {
    parent = url.pathname;
    key = integrationPageHref(integration);
    title = integration === 'new' ? 'Add integration' : 'Integration';
  } else if (review) {
    parent = review === 'catalogue-review' ? url.pathname
      : reviewSource ? integrationPageHref(reviewSource) : '/settings/integrations?view=catalogue-review';
    key = review === 'catalogue-review' ? `${url.pathname}?view=${review}`
      : catalogueReviewHref(review === 'unmatched-trakt' ? 'trakt' : 'jellyfin', reviewSource);
    title = review === 'catalogue-review' ? 'Catalogue review' : review === 'unmatched' ? 'Unmatched Jellyfin items' : 'Unmatched Trakt items';
  } else if (member) {
    const fromFeatures = url.searchParams.get('from') === 'features';
    const before = settingsInstanceId(url.searchParams.get('before'));
    const listing = fromFeatures ? '/settings/features-policy' : url.pathname;
    parent = memberView && !fromFeatures ? memberPageHref(member, undefined, before) : before ? `${listing}?before=${before}` : listing;
    key = memberPageHref(member, memberView);
    title = memberView ? memberPages[memberView].label : 'Member';
  } else if (invitationView) {
    key = `${url.pathname}?view=${invitationView}`;
    title = invitationView === 'invites' ? 'Invitations' : 'Access presets';
  } else if (demand) {
    parent = url.pathname;
    key = '/settings/admin?demand=1';
    title = 'Missing titles';
  }

  const depth = parent === home ? 1
    : section === 'api' || section === 'pending' || review && review !== 'catalogue-review' || member && !memberView ? 3
    : memberView ? url.searchParams.get('from') === 'features' ? 3 : 4 : 2;

  return { key, title, depth, admin, quick, home, parent, section, policy, demand, accountView, adminView, service, integration, review, reviewSource, member, memberView, invitationView } as const;
}

export type SettingsPage = ReturnType<typeof settingsPage>;
