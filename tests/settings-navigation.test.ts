import { expect, test } from 'bun:test';
import { catalogueReviewHref, connectionPageHref, integrationPageHref, memberPageHref, quickAccessHome, settingsPage, settingsTarget, settingsTargetAllowed } from '../src/lib/settings/navigation';
import { layoutSettingsData, settingsUsesLayout } from '../src/lib/settings/view-data';
import { analyticsHref, analyticsQuery } from '../src/lib/analytics/navigation';

const base = new URL('https://coast.fixture');

test('analytics drilldowns preserve report filters and isolate the two settings areas', () => {
  const admin = { role: 'admin' }, member = { role: 'user' };
  const enabled = { analyticsDashboard: true };
  for (const href of ['/settings/insights', '/settings/library-insights']) {
    const target = settingsTarget(href, base)!;
    expect(settingsTargetAllowed(target, admin)).toBe(false);
    expect(settingsTargetAllowed(target, admin, enabled)).toBe(true);
    expect(settingsTargetAllowed(target, member, enabled)).toBe(false);
    expect(settingsTargetAllowed(target, { role: 'user', access: { libraryOnly: true } }, enabled)).toBe(false);
    expect(settingsTargetAllowed(target, { role: 'admin', access: { libraryOnly: true } }, enabled)).toBe(false);
  }
  const policy = settingsTarget('/settings/analytics-policy', base)!;
  expect(settingsTargetAllowed(policy, admin)).toBe(true);
  expect(settingsTargetAllowed(policy, member, enabled)).toBe(false);
  const personal = settingsTarget('/settings/insights', base)!;
  expect(personal.admin).toBe(false);
  const overview = new URL('/settings/library-insights?scope=admin&report=requests&profileId=member1&period=month&month=2026-11&medium=watch&evidence=observed&window=7&group=recent&page=3', base);
  expect(analyticsQuery(overview, false).get('scope')).toBe('personal');
  expect(analyticsQuery(overview, false).has('profileId')).toBe(false);
  const title = new URL(analyticsHref(overview, true, { report: 'title', workId: 'film1' }, true), base);
  expect(title.pathname).toBe('/settings/library-insights');
  expect(Object.fromEntries(title.searchParams)).toEqual({
    report: 'title', period: 'month', month: '2026-11', medium: 'watch', evidence: 'observed',
    window: '7', profileId: 'member1', workId: 'film1',
  });
  const next = new URL(analyticsHref(title, true, { page: '2' }), base);
  expect(next.searchParams.get('workId')).toBe('film1');
  expect(next.searchParams.get('page')).toBe('2');
});

test('personal and admin share one settings entry point while admin sections retain their access rules', () => {
  const viewer = { role: 'user' };
  const personal = settingsTarget('/settings', base)!;
  const admin = settingsTarget('/settings?area=admin', base)!;
  const quick = settingsTarget(quickAccessHome, base)!;

  expect(settingsTargetAllowed(personal, viewer)).toBe(true);
  expect(settingsTargetAllowed(quick, viewer)).toBe(true);
  expect(settingsTargetAllowed(quick, { role: 'user', access: { libraryOnly: true } })).toBe(true);
  expect(settingsPage(new URL(quick.href, base))).toMatchObject({ title: 'Quick access', key: quickAccessHome, quick: true, admin: false });
  expect(admin).toEqual(personal);

  for (const href of ['/settings/accounts', '/settings/maintenance']) {
    const target = settingsTarget(href, base)!;
    expect(settingsTargetAllowed(target, viewer)).toBe(false);
    expect(settingsTargetAllowed(target, { role: 'admin' })).toBe(true);
    expect(settingsTargetAllowed(target, { role: 'admin', access: { libraryOnly: true } })).toBe(false);
    expect(settingsPage(new URL(target.href, base))).toMatchObject({ parent: '/settings', depth: 1, admin: true });
  }
  expect(settingsTarget('/settings/general', base)).toBeNull();
});

test('sidebar subpages keep their parent and do not animate when only pagination changes', () => {
  const page = (href: string) => settingsPage(new URL(href, base));

  expect(page('/settings/appearance')).toMatchObject({ parent: '/settings', depth: 1 });
  expect(page('/settings/seasonal-effects')).toMatchObject({ parent: '/settings/appearance', depth: 2, admin: false });
  expect(page('/settings/ui-reference')).toMatchObject({ parent: '/settings/developer', depth: 3, admin: true });
  expect(page('/settings/pending')).toMatchObject({ parent: '/settings/sync', depth: 3 });
  for (const section of ['features', 'language', 'collection']) {
    expect(page(`/settings/${section}`)).toMatchObject({ parent: '/settings', depth: 1 });
  }
  expect(page('/settings/api')).toMatchObject({ parent: '/settings/account?view=advanced', depth: 3 });
  expect(page('/settings/users?view=invites')).toMatchObject({ parent: '/settings/accounts', title: 'Invitations' });
  expect(page('/settings/backups')).toMatchObject({ parent: '/settings/maintenance', depth: 2 });
  expect(page('/settings/policies?view=playback')).toMatchObject({ parent: '/settings/policies', policy: 'playback' });
  expect(page('/settings/policies#metadata')).toMatchObject({ policy: 'library', key: '/settings/policies?view=library' });
  const review = '/settings/integrations?view=unmatched-trakt';
  expect(page(review)).toMatchObject({ parent: '/settings/integrations?view=catalogue-review', depth: 3 });
  expect(page(`${review}&page=2`).key).toBe(page(review).key);
  expect(page('/settings/admin?page=2')).toMatchObject({ key: '/settings/admin?demand=1', parent: '/settings/admin' });
});

test('new settings destinations retain their position and access boundaries', () => {
  const id = '36c57e64-e15d-44f8-b9ed-ce05292e227e';
  const cursor = 'f37cf337-9d84-46e9-9ff6-f4e278b08d4e';
  const page = (href: string) => settingsPage(new URL(href, base));
  const managed = { role: 'user', access: { libraryOnly: true } };

  expect(page(connectionPageHref(id))).toMatchObject({ service: id, parent: '/settings/connections', depth: 2, admin: false });
  expect(page(integrationPageHref(id))).toMatchObject({ integration: id, parent: '/settings/integrations', depth: 2, admin: true });
  expect(page(catalogueReviewHref('trakt', id, 2))).toMatchObject({
    reviewSource: id, parent: integrationPageHref(id), key: catalogueReviewHref('trakt', id),
  });
  expect(page(memberPageHref(id, 'access', cursor))).toMatchObject({ member: id, parent: memberPageHref(id, undefined, cursor), depth: 4 });
  const permissions = memberPageHref(id, 'features', cursor);
  expect(page(permissions)).toMatchObject({ member: id, parent: memberPageHref(id, undefined, cursor), title: 'Feature permissions', depth: 4 });
  expect(settingsTargetAllowed(settingsTarget(permissions, base)!, { role: 'user' })).toBe(false);
  expect(settingsTargetAllowed(settingsTarget(permissions, base)!, { role: 'admin' })).toBe(true);
  expect(settingsTarget('/settings/features-policy', base)).toBeNull();
  expect(page('/settings/admin?view=announcements')).toMatchObject({ parent: '/settings/admin', title: 'Announcements' });
  for (const href of ['/settings/privacy', '/settings/notifications', '/settings/language', '/settings/playback', '/settings/seasonal-effects']) {
    expect(settingsTargetAllowed(settingsTarget(href, base)!, managed)).toBe(true);
  }
  for (const href of ['/settings/sync', '/settings/playback-invitations', connectionPageHref(id), integrationPageHref(id), memberPageHref(id, 'access')]) {
    expect(settingsTargetAllowed(settingsTarget(href, base)!, managed)).toBe(false);
  }
});

test('both Personalise URLs open the gated Settings page', () => {
  const target = settingsTarget('/personalise', base)!;
  const viewer = { role: 'user', access: { libraryOnly: true } };
  expect(settingsTarget('/settings/personalise', base)).toEqual(target);
  expect(settingsTargetAllowed(target, viewer)).toBe(false);
  expect(settingsTargetAllowed(target, viewer, { cardLayouts: true })).toBe(true);
  expect(settingsPage(new URL(target.href, base))).toMatchObject({ title: 'Personalise', parent: '/settings/appearance', depth: 2 });
});

test('preference pages reuse the layout snapshot while live data pages still need the server', () => {
  const page = (href: string) => settingsPage(new URL(href, base));
  for (const href of ['/settings', '/settings/features', '/settings/notifications', '/settings/appearance', '/settings/seasonal-effects', '/settings/ui-reference', '/settings/language',
    '/settings/playback', '/settings/privacy', '/settings/account?view=profile', '/settings?area=admin', '/settings/policies']) {
    expect(settingsUsesLayout(page(href), false)).toBe(true);
  }
  for (const href of ['/settings/personalise', '/settings/connections', '/settings/account?view=security', '/settings/sync',
    '/settings/pending', '/settings/playback-invitations', '/settings/api', '/settings/users', '/settings/policies?view=network']) {
    expect(settingsUsesLayout(page(href), false)).toBe(false);
  }
  expect(settingsUsesLayout(page('/settings/account'), true)).toBe(false);
  const policy = { subtitleLanguages: ['fr'], subtitlesAlways: true, allowNotificationSilencing: false, featurePermissions: { richToasts: true } };
  expect(layoutSettingsData(page('/settings/notifications'), {}, policy)).toMatchObject({
    section: 'notifications', featurePermissions: { richToasts: true }, allowNotificationSilencing: false,
    defaults: { subtitleLanguages: ['fr'], subtitlesAlways: true }, providers: [], config: null,
  });
});
