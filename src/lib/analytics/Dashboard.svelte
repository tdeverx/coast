<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { page } from '$app/state';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { useClient } from '#lib/ui/client-context.js';
  import { message } from '#lib/ui/client.js';
  import { quickAccessHome, settingsHome } from '#lib/settings/navigation.js';
  import { popularityLabels, type AnalyticsReport, type AnalyticsReportName } from './reports.js';
  import { analyticsFilters, analyticsHref, analyticsQuery, analyticsViews, type AnalyticsLink } from './navigation.js';
  import ReportView from './ReportView.svelte';

  let { url, admin, onnavigate, onback }: {
    url: URL; admin: boolean;
    onnavigate: (href: string, options?: { replace?: boolean }) => void;
    onback: (href: string) => void;
  } = $props();
  const { api } = useClient();
  const query = $derived(analyticsQuery(url, admin));
  const requestKey = $derived(query.toString());
  const report = $derived((query.get('report') ?? 'overview') as AnalyticsReportName);
  const ranking=$derived((query.get('ranking')??'audience') as keyof typeof popularityLabels);
  const hasEvidenceFilter = $derived(!['sharing', 'reliability'].includes(report));
  const playbackEvidence = $derived(report === 'requests' || report === 'discovery');
  const evidenceLabels = $derived(playbackEvidence
    ? { either: 'Any recorded play', observed: 'Observed plays only', reported: 'Reported plays only' }
    : report==='popularity' && ranking==='requests' ? {either:'All request records',observed:'Coast submissions',reported:'Seerr-confirmed requests'} : analyticsFilters.evidence);
  const appliedFilters = $derived([
    query.get('medium') !== 'all' && analyticsFilters.medium[query.get('medium') as keyof typeof analyticsFilters.medium],
    hasEvidenceFilter && query.get('evidence') !== 'either' && evidenceLabels[query.get('evidence') as keyof typeof evidenceLabels],
    report === 'requests' && query.has('window') && query.get('window') + '-day follow-up',
  ].filter(Boolean).join(' · '));
  const period = $derived(query.get('period') ?? '30d');
  const currentPage = $derived(Math.max(1, Number(query.get('page')) || 1));
  const compactHome = $derived(url.pathname === settingsHome);
  const summaryHref = $derived(analyticsHref(url, admin, report === 'overview'
    ? { report: undefined, profileId: undefined } : { report: undefined }, true));
  const parentHref = $derived(query.get('report') || query.has('profileId') ? summaryHref : settingsHome);
  const title = $derived(report === 'overview' ? admin ? 'Library activity' : 'Your activity' : analyticsViews[report] ?? 'Activity');
  const ranges = analyticsFilters.period;
  let result = $state.raw<AnalyticsReport>();
  let loading = $state(true), error = $state(''), attempt = $state(0);
  let scroller: HTMLDivElement;
  let heading: HTMLHeadingElement;
  let dateEditor = $state<'month' | 'custom'>();
  let month = $state(''), from = $state(''), to = $state('');
  let lastPage: string | undefined;
  const scrollPositions = new Map<string, number>();

  function target(link: AnalyticsLink) {
    return analyticsHref(url, admin, { ...link }, true);
  }
  function detailLink(link: AnalyticsLink) {
    if (report === 'title' && link.report === 'title' && link.workId === query.get('workId')
        && (!link.profileId || link.profileId === query.get('profileId'))) return;
    return target(link);
  }
  function update(values: Record<string, string | undefined>) {
    dateEditor = undefined;
    onnavigate(analyticsHref(url, admin, values), { replace: !compactHome });
  }
  function choosePeriod(next: string) {
    if (next !== 'month' && next !== 'custom') {
      update({ period: next, month: undefined, from: undefined, to: undefined });
      return;
    }
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    month = query.get('month') ?? today.slice(0, 7);
    from = query.get('from') ?? new Date(now.valueOf() - 29 * 86400000).toISOString().slice(0, 10);
    to = query.get('to') ?? today;
    dateEditor = next;
  }
  function returnToParent() {
    const previous = page.state.settingsPreviousHref;
    if (!compactHome && previous && previous !== url.pathname + url.search) onback(previous);
    else onback(parentHref);
  }

  $effect.pre(() => {
    const key = requestKey;
    return () => {
      if (!scroller || untrack(() => loading)) return;
      scrollPositions.set(key, scroller.scrollTop);
      if (scrollPositions.size > 64) scrollPositions.delete(scrollPositions.keys().next().value!);
    };
  });
  $effect(() => {
    const key = requestKey;
    void attempt;
    const controller = new AbortController();
    const changed = lastPage !== key;
    const wasOpen = lastPage !== undefined;
    lastPage = key;
    loading = true;
    error = '';
    if (changed) result = undefined;
    void api<AnalyticsReport>('analytics?' + key, undefined, 'GET', { signal: controller.signal }).then(async response => {
      if (controller.signal.aborted) return;
      result = response;
      loading = false;
      await tick();
      if (controller.signal.aborted || !changed) return;
      if (scroller) scroller.scrollTop = scrollPositions.get(key) ?? 0;
      if (wasOpen || !compactHome) heading?.focus({ preventScroll: true });
    }).catch(cause => {
      if (!controller.signal.aborted) { error = message(cause); loading = false; }
    });
    return () => controller.abort();
  });
</script>

<div class="dashboard" bind:this={scroller} data-select-viewport aria-label={admin ? 'Library analytics' : 'Personal analytics'} role="region">
  <div class="dashboard-inner">
    {#if !compactHome}
      <button class="back" onclick={returnToParent}><Icon name="arrowLeft" size={16}/>{report === 'overview'
        ? page.state.settingsPreviousHref === quickAccessHome ? 'Quick access' : 'Settings'
        : 'Back'}</button>
    {/if}
    <header class="dashboard-header">
      <div class="heading-period">
        <h2 tabindex="-1" bind:this={heading}>{result?.title ?? title}</h2>
        <Button menu label="Choose reporting period" text={result?.periodLabel ?? ranges[period as keyof typeof ranges] ?? 'Period'} material="clear" icon="calendar">
          {#each Object.entries(ranges) as [key, label]}
            <Button item selection="radio" checked={key === period} onclick={() => choosePeriod(key)}>{label}</Button>
          {/each}
        </Button>
      </div>
      <div class="toolbar">
        {#if report==='popularity'}
          <Button menu label="Rank titles by" text={popularityLabels[ranking]} material="clear" icon="list">
            {#each Object.entries(popularityLabels) as [key,label]}
              <Button item selection="radio" checked={key===ranking} onclick={()=>update({ranking:key})}>{label}</Button>
            {/each}
          </Button>
        {/if}
        <Button menu label="Choose report" icon="list" material="clear">
          {#each Object.entries(analyticsViews) as [key, label]}
            {#if key !== 'title'}<Button item selection="radio" checked={report === key} href={target({report: key as AnalyticsReportName})}>{label}</Button>{/if}
          {/each}
        </Button>
        <Button menu label="Filter report" icon="filter" material="clear">
          {#each (hasEvidenceFilter ? [['medium','Medium'], ['evidence', playbackEvidence ? 'Playback evidence' : 'Evidence']] : [['medium','Medium']]) as [key, label]}
            <Button menu {label}>
              {#each Object.entries(key === 'evidence' ? evidenceLabels : analyticsFilters.medium) as [value, text]}
                <Button item selection="radio" checked={(query.get(key) ?? (key === 'medium' ? 'all' : 'either')) === value}
                  onclick={() => update({[key]: value})}>{text}</Button>
              {/each}
            </Button>
          {/each}
          {#if report === 'requests'}
            <Button menu label="Follow-up window">
              {#each Object.entries(analyticsFilters.window) as [value, text]}
                <Button item selection="radio" checked={(query.get('window') ?? '30') === value} onclick={() => update({window: value})}>{text}</Button>
              {/each}
            </Button>
          {/if}
        </Button>
      </div>
    </header>
    {#if dateEditor}
      <form class="date-form" onsubmit={event => {
        event.preventDefault();
        if (dateEditor === 'month') update({ period: 'month', month, from: undefined, to: undefined });
        else update({ period: 'custom', month: undefined, from, to });
      }}>
        {#if dateEditor === 'month'}<label>Month<input type="month" bind:value={month} required/></label>
        {:else}<label>From<input type="date" bind:value={from} max={to || undefined} required/></label><label>Through<input type="date" bind:value={to} min={from || undefined} required/></label>{/if}
        <Button type="submit" size="segment">Apply</Button><Button size="segment" emphasis="subtle" onclick={() => dateEditor = undefined}>Cancel</Button>
      </form>
    {/if}
    {#if result?.scopeLabel}
      <div class="scope"><strong>{result.scopeLabel}</strong>
        <button class="text-link" onclick={() => update({ profileId: undefined })}>Show all profiles</button>
      </div>
    {/if}
    {#if appliedFilters}<p class="period">{appliedFilters}</p>{/if}
    <ReportView overview={report === 'overview'} data={result} link={detailLink} {loading} {error} retry={() => attempt++}/>
    {#if currentPage > 1 || result?.hasMore}
      <nav class="pagination" aria-label="Report pages">
        {#if currentPage > 1}<Button href={analyticsHref(url,admin,{page:String(currentPage - 1)})}>Previous page</Button>{/if}
        <span>Page {currentPage}</span>
        {#if result?.hasMore}<Button href={analyticsHref(url,admin,{page:String(currentPage + 1)})}>Next page</Button>{/if}
      </nav>
    {/if}
  </div>
</div>

<style>
  .dashboard { height:100%; min-height:0; overflow:auto; overflow-anchor:none; scrollbar-gutter:stable; overscroll-behavior:contain; container-type:inline-size; }
  .dashboard-inner { display:grid; align-content:start; gap:var(--auth-gap); min-height:100%;
    padding:max(var(--gutter),env(safe-area-inset-top)) var(--gutter) max(var(--gutter),env(safe-area-inset-bottom)); }
  .dashboard-header,.heading-period,.toolbar,.pagination,.date-form,.scope { display:flex; align-items:center; flex-wrap:wrap; gap:var(--auth-action-gap); }
  .dashboard-header { justify-content:space-between; gap:var(--auth-gap); }
  .heading-period { min-width:0; gap:var(--auth-gap); }
  .dashboard-header { margin-block-end:var(--auth-action-gap); }
  h2 { margin:0; font-size:var(--text-hero-mobile); font-weight:var(--weight-bold); line-height:var(--leading-tight); letter-spacing:var(--tracking-tight); }
  h2:focus { outline:0; }
  .back { display:inline-flex; justify-self:start; align-items:center; gap:4px; font-weight:var(--weight-semibold); color:var(--ink); }
  .period { margin:0; color:var(--muted); font-size:var(--text-md); }
  .date-form label { display:grid; gap:4px; }
  .date-form input { color-scheme:dark; padding:6px; }
  .pagination { justify-content:center; }
  @container (min-width:860px) { h2 { font-size:var(--text-hero); line-height:var(--leading-solid); } }
  @container (max-width:580px) {
    .dashboard-header { align-items:flex-start; }
    .heading-period { flex:1; }
    h2 { font-size:var(--text-2xl); }
  }
  @container (max-width:480px) { .dashboard-inner { padding-inline:16px; } }
</style>
