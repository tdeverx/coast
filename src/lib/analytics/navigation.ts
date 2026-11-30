import type { AnalyticsReportName, AnalyticsTarget } from './reports.js';

export const analyticsViews = {
  overview: 'Overview', popularity:'Title rankings', title: 'Title history', requests: 'Request outcomes', discovery: 'Search & discovery',
  habits: 'Habits', sharing: 'Sharing', reliability: 'Playback reliability', activity: 'Activity history',
} as const satisfies Record<AnalyticsReportName, string>;

export const analyticsFilters = {
  period: { '7d': 'Last 7 days', '30d': 'Last 30 days', month: 'Calendar month', year: 'Last year', all: 'All time', custom: 'Custom dates' },
  medium: { all: 'All media', watch: 'Watch', listen: 'Listen', read: 'Read', play: 'Play' },
  evidence: { either: 'All evidence', observed: 'Directly observed', reported: 'Reported only' },
  window: { '7': '7 days', '30': '30 days' },
} as const;

export type AnalyticsLink = AnalyticsTarget;

export function analyticsSection(admin: boolean) {
  return admin ? '/settings/library-insights' : '/settings/insights';
}

export function analyticsQuery(url: URL, admin: boolean) {
  const params = new URLSearchParams({scope: admin ? 'admin' : 'personal'});
  for (const key of ['report', 'period', 'month', 'from', 'to', 'medium', 'evidence', 'window', 'ranking', 'workId', 'group', 'page']) {
    const value = url.searchParams.get(key);
    if (value) params.set(key, value);
  }
  if (admin && url.searchParams.has('profileId')) params.set('profileId', url.searchParams.get('profileId')!);
  return params;
}

export function analyticsHref(url: URL, admin: boolean, updates: Record<string, string | undefined>, changeReport = false) {
  const params = analyticsQuery(url, admin);
  params.delete('scope');
  if (changeReport) {
    params.delete('workId');
    params.delete('group');
    if(updates.report!=='popularity')params.delete('ranking');
  }
  params.delete('page');
  for (const [key, value] of Object.entries(updates)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  return analyticsSection(admin) + (query ? '?' + query : '');
}
