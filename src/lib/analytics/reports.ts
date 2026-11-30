export const analyticsReports = ['overview', 'popularity', 'title', 'requests', 'discovery', 'habits', 'sharing', 'reliability', 'activity'] as const;
export const popularityRankings=['audience','plays','repeats','time','interest','requests'] as const;
export const popularityLabels={audience:'Distinct audience',plays:'Plays',repeats:'Repeats',time:'Measured time',interest:'Detail interest',requests:'Requests'} as const satisfies Record<typeof popularityRankings[number],string>;
export type AnalyticsReportName = typeof analyticsReports[number];
export type AnalyticsTarget = {
  report: AnalyticsReportName; workId?: string; profileId?: string; group?: string;
};
export type AnalyticsItem = {
  label: string; value: string; detail?: string; artwork?: string; artworkAspect?: 'landscape' | 'portrait' | 'square'; target?: AnalyticsTarget; fraction?: number; date?: string; comparison?: string;
};
export type AnalyticsChartPoint = { label: string; value: number; displayValue?: string };
export type AnalyticsReport = {
  title: string; periodLabel: string; scopeLabel?: string; coverage: string; highlights: AnalyticsItem[]; metrics: AnalyticsItem[];
  metricsDisplay?: 'request-outcomes';
  groups: {title: string; items: AnalyticsItem[]; chart?: AnalyticsChartPoint[]; display?: 'request-outcomes' | 'viewing-time'}[]; page: number; hasMore: boolean;
};
