<script lang="ts">
  import { reportFailure, useClient } from '#lib/ui/client-context.js';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import { defaultSeasonalPreferences } from '#lib/seasonal/defaults.js';
  import { seasonalPreview } from '#lib/seasonal/preview.js';
  import AccountAccessControls from './AccountAccessControls.svelte';
  import { metadataFamilies, metadataProviders, sourcePreference, type MetadataFamily, type MetadataProviderName } from '#lib/catalogue/metadata/resolve.js';
  import ServiceHeader from '#lib/auth/ui/ServiceHeader.svelte';
  import GlassSeparator from '#lib/auth/ui/GlassSeparator.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import Toggle from '#lib/ui/components/Toggle.svelte';
  import { profilePath } from '#lib/profile/url.js';
  import { diagnosticLevels } from '#lib/diagnostics.js';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import SettingsOverview from '#lib/settings/SettingsOverview.svelte';
  import MemberFeaturePermissions from '#lib/settings/MemberFeaturePermissions.svelte';
  import SettingsSidebar from '#lib/settings/SettingsSidebar.svelte';
  import { canViewAnalytics } from '#lib/analytics/access.js';
  import { analyticsHref, analyticsViews } from '#lib/analytics/navigation.js';
  import UnmatchedCatalogueItems from '#lib/settings/UnmatchedCatalogueItems.svelte';
  import { detailPanelHref } from '#lib/media/detail-target.js';
  import type { LayoutData } from '../../../routes/(classic)/$types';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import { experimentalFeatures, featureDefinitions, featurePreferenceEnabled, type Feature, type FeatureChoices } from '#lib/features.js';
  import {apiScopes,apiScopeLabels,type ApiScope} from '#lib/public-api.js';
  import { collectionCategories, collectionRules } from '#lib/collection/preferences.js';
  import { categoryEnabled } from '#lib/experimental.js';
  import { traktPreferences } from '#lib/providers/trakt/access.js';
  import {audiences,socialSections,socialCategories} from '#lib/social/model.js';
  import {
    settingsTitles as titles,
    preferenceFields,
    policyPages,
    selectSettings,
  } from '#lib/settings/sections.js';
  import ConflictList from '#lib/ui/components/ConflictList.svelte';
  import { page } from '$app/state';
  import { onDestroy, untrack } from 'svelte';
  import { beforeNavigate, goto } from '$app/navigation';
  import { backMediaDetails, navigateMedia } from '#lib/ui/media-navigation.js';
  import { accountPages, adminOverviewPages, connectionPageHref, memberPageHref, memberPages, personaliseSettings, quickAccessHome, settingsHome, settingsPage } from '#lib/settings/navigation.js';
  import type { CardLayout, CardLayoutTarget, CardLayouts } from '#lib/ui/cards/layout.js';

  import { message, refreshRouteDependencies } from '#lib/ui/client.js';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon, { type IconName } from '#lib/ui/components/Icon.svelte';
  import Dialog from '#lib/ui/components/Dialog.svelte';
  import QueueList from '#lib/ui/components/QueueList.svelte';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  const loadJobs = () => import('#lib/ui/components/JobsSettings.svelte');
  const loadBackups = () => import('#lib/backups/BackupSettings.svelte');
  const loadBenchmarks = () => import('#lib/benchmarks/BenchmarkSettings.svelte');
  const loadDemand = () => import('#lib/settings/AdminDemand.svelte');
  const loadIntegrations = () => import('#lib/ui/components/IntegrationSettings.svelte');
  const loadConnections = () => import('#lib/ui/components/ConnectionCard.svelte');
  const loadMemberInvites = () => import('#lib/auth/ui/MemberInvites.svelte');
  const loadInvites = () => import('./AdminInviteSettings.svelte');
  const loadSeasonalControls = () => import('../SeasonalEffectsSettings.svelte');
  const loadReferenceEditor = () => import('../../../routes/(classic)/ui-preview/ReferenceEditor.svelte');
  const { change, preview, feedback } = useClient();
  type CardEditor = typeof import('#lib/ui/cards/editor/CardLayoutEditor.svelte').default;
  let { data, target, open = true, onclose, onclosed, onsection = navigateMedia, cardEditor: LoadedCardEditor, collectionPolicy }: {
    data: Pick<LayoutData, 'user' | 'capabilities' | 'experimentalMusic' | 'experimentalGaming' | 'experimentalBooks' | 'experimentalComics'>
      & Awaited<ReturnType<typeof import('../data.server.js').loadSettingsData>>;
    target?: string; open?: boolean; onclose?: () => void; onclosed?: () => void; onsection?: (href: string, options?: { replace?: boolean }) => void;
    cardEditor?: CardEditor;
    collectionPolicy?: { enabled: boolean; retentionDays: number };
  } = $props();
  let mounted = true;
  onDestroy(() => { mounted = false; });
  const settingsUrl = $derived(new URL(target ?? page.url.href, page.url.href));
  const location = $derived(settingsPage(settingsUrl));
  const viewer = $derived(preview ? data.user : page.data.user);
  const capabilities = $derived(preview ? data.capabilities : page.data.capabilities);
  const showAdmin = $derived(canViewAnalytics(viewer));
  const showAnalytics = $derived(showAdmin && capabilities?.analyticsDashboard === true);
  const personalising = $derived(location.section === 'personalise');
  const referenceOpen = $derived(location.section === 'ui-reference' && showAdmin);
  const analyticsSectionOpen = $derived(showAnalytics && (location.section === 'insights' || location.section === 'library-insights'));
  const dashboardOpen = $derived(open && analyticsSectionOpen);
  const returnToQuickAccess = $derived(!preview && page.state.settingsPreviousHref === quickAccessHome
    && location.parent === settingsHome);
  const loadAnalytics = () => import('#lib/analytics/Dashboard.svelte');
  const loadAnalyticsPolicy = () => import('#lib/analytics/CollectionPolicy.svelte');
  function backAnalytics(href: string) {
    if (!preview && href === page.state.settingsPreviousHref && (page.state.mediaDetailDepth ?? 1) > 1) void backMediaDetails();
    else void onsection(href, { replace: true });
  }
  let previousLocation = untrack(() => location);
  let returnFromPersonalise = $state(false);
  $effect.pre(() => {
    if (location.key === previousLocation.key) return;
    returnFromPersonalise = previousLocation.section === 'personalise' && !personalising;
    previousLocation = location;
  });
  const loadCardEditor = () => import('#lib/ui/cards/editor/CardLayoutEditor.svelte');
  const saveCardLayout = (target: CardLayoutTarget, layout: CardLayout | null) =>
    change<CardLayouts>('settings/card-layout', { target, layout });
  const identity = $derived({
    name: viewer?.settings.profile?.displayName || viewer?.username || 'Account',
    avatar: viewer?.settings.profile?.avatar,
  });
  const quickAccount = $derived({
    name: identity.name,
    avatar: identity.avatar,
    href: viewer && !viewer.access?.libraryOnly ? profilePath(viewer.username) : undefined,
    canSwitch: preview ? capabilities?.homeProfiles === true : page.data.canSwitchProfile === true,
    showStatus: !!viewer && !viewer.access?.libraryOnly && capabilities?.presence === true,
    manageProfiles: preview ? undefined : page.data.activeHomeProfile ? 'Your profile'
      : page.data.canSwitchProfile ? 'Manage profiles' : page.data.linkedHomes ? 'Your profile' : undefined,
    showPlanning: !!viewer && !viewer.access?.libraryOnly && capabilities?.planning === true,
  });
  let undoReset = $state<Record<string, unknown>>();
  const draftForm = 'coast-settings-draft';
  const connectionProviders = $derived(data.providers.filter(provider =>
    provider.enabled && !['tmdb', 'igdb'].includes(provider.provider)));
  const connection = $derived(connectionProviders.find(provider => provider.id === location.service));
  const integration = $derived(data.providers.find(provider => provider.id === location.integration));
  const member = $derived(data.accounts.items.find(account => account.id === location.member));
  const headingLocation = $derived({
    ...location,
    parent: returnToQuickAccess ? quickAccessHome : location.parent,
    title: connection?.name ?? integration?.name ?? (
      !location.memberView && member ? member.settings.profile?.displayName || member.username
      : location.section === 'playback' && viewer?.access?.libraryOnly ? 'Reading' : location.title
    ),
  });
  const linkedJellyfinSources = $derived(data.providers.flatMap(provider =>
    provider.provider === 'jellyfin' && provider.connection?.status === 'connected'
      ? [{ id: provider.connection.id, name: provider.name }] : []));
  const dynamicCollectionExports = $derived(data.providers.flatMap(provider => {
    const connection = provider.connection;
    if (provider.provider !== 'trakt' || connection?.status !== 'connected' ||
        !traktPreferences(connection.settings).export.collection) return [];
    const projection = connection.settings.collectionProjection as
      { enabled?: boolean; scope?: string; source?: string; availableOnly?: boolean } | undefined;
    return projection?.enabled && projection.scope !== 'fixed' && (projection.source === 'server' || projection.availableOnly)
      ? [provider.name] : [];
  }));
  const availableFeatures = $derived(featureDefinitions.filter(([key]) => key !== 'richToasts' && data.featurePermissions[key]));
  const featureGroups = $derived(([
    { label: 'Optional features', rows: availableFeatures.filter(([key]) => !experimentalFeatures.includes(key)) },
    { label: 'Experiments', rows: availableFeatures.filter(([key]) => experimentalFeatures.includes(key)) },
  ] as const).filter(group => group.rows.length));
  const featureIcons: Record<Feature, IconName> = {
    screen: 'film', music: 'volume', game: 'gamepad', book: 'library', comic: 'layers',
    newInterface: 'sparkle', personalisation: 'sparkle', cardLayouts: 'image', social: 'friends', presence: 'broadcast',
    playback: 'play', reader: 'library', parties: 'party', planning: 'calendar', sharing: 'share',
    requests: 'request', richToasts: 'bell', cardTasteScores: 'sparkle', homeProfiles: 'friends', browseSidebar: 'menu',
    rowReflections: 'image', api: 'key', analyticsDashboard: 'history',
  };

  const canEditName = $derived(location.accountView === 'profile' && !!viewer && !viewer.access?.libraryOnly);
  let displayName = $state(untrack(() => viewer?.settings.profile?.displayName ?? ''));
  const choices = <const Value extends string>(pairs: readonly (readonly [Value, string])[], icon?: IconName) =>
    pairs.map(([id, label]) => ({ id, label, icon }));
  const regions = choices([
    ['GB', 'United Kingdom'], ['US', 'United States'], ['CA', 'Canada'], ['AU', 'Australia'],
    ['DE', 'Germany'], ['FR', 'France'], ['JP', 'Japan'], ['IN', 'India'],
  ], 'discover');
  const audienceIcons = { public: 'discover', friends: 'friends', private: 'shield' } as const;
  const audiencesOptions = audiences.map(id => ({ id, label: id[0].toUpperCase() + id.slice(1), icon: audienceIcons[id] }));
  const profileAudiences = [{ id: 'default', label: 'Use profile audience', icon: 'user' }, ...audiencesOptions] as const;
  const categoryAudiences = audiencesOptions.map(option => option.id === 'public' ? { ...option, label: 'Use section audience' } : option);
  const socialSectionIcons = {
    details: 'info', collection: 'collection', activity: 'history', progress: 'clock', favourites: 'heart',
    ratings: 'star', presence: 'broadcast', reactions: 'smile', insights: 'sparkle',
  } as const;
  const sharingMedia = {
    screen: { label: 'Films & TV', icon: 'film' }, music: { label: 'Music', icon: 'volume' },
    game: { label: 'Games', icon: 'gamepad' }, book: { label: 'Books', icon: 'library' },
    comic: { label: 'Comics', icon: 'layers' },
  } as const;
  const socialNotificationOptions = [
    ['friend-accepted', 'Friend requests accepted', 'userCheck'],
    ['recommendation', 'Recommendations', 'sparkle'],
    ['reaction', 'Reactions', 'smile'],
    ['synced-invite', 'Synced session invitations', 'party'],
  ] as const;
  const notificationOptions = choices([
    ['normal', 'Dismiss automatically'], ['persistent', 'Keep until dismissed'],
  ], 'bell');
  const personalNotifications = [{ id: 'default', label: 'Use installation default', icon: 'bell' }, ...notificationOptions] as const;
  const roles = choices([['user', 'Member'], ['admin', 'Administrator']], 'user');
  let newAccountRole = $state<'user' | 'admin'>('user');
  let noticePresentation = $state<'normal' | 'persistent'>('normal');
  const diagnosticsOptions = diagnosticLevels.map(id => ({ id, label: id[0].toUpperCase() + id.slice(1), icon: 'list' as const }));
  const siteAccessOptions = choices([
    ['private', 'Private · sign-in required'], ['public-profiles', 'Private site · public profiles only'],
    ['public-read-only', 'Public read-only · profiles, Discover and media details'],
  ], 'shield');
  const registrationOptions = choices([['invite', 'Invite code required'], ['open', 'Open sign-ups']], 'ticket');
  const providerOptions = [
    { id: 'jellyfin', label: 'Jellyfin', icon: 'jellyfin' },
    { id: 'trakt', label: 'Trakt', icon: 'trakt' },
    { id: 'either', label: 'Jellyfin or Trakt', icon: 'link' },
    { id: 'none', label: 'None', icon: 'link' },
  ] as const;
  const deliveryOptions = choices([
    ['direct-and-relay', 'Direct and relayed/transcoded playback'], ['relay-only', 'Relay/transcode only'],
  ], 'play');
  const subtitleOptions = choices([['off', 'Off'], ['preferred', 'Preferred languages'], ['always', 'Always enable']], 'subtitles');


  let bulkAccess=$state(false),selectingAccounts=$state(false),selectedAccounts=$state<string[]>([]);
  const membersPage = $derived(settingsUrl.searchParams.get('before'));
  $effect(() => {
    // Route changes drop the previous list's selection, while a data refresh preserves it.
    data.usersTab;
    membersPage;
    location.member;
    location.memberView;
    selectedAccounts = [];
    bulkAccess = false;
    selectingAccounts = false;
    editing = null;
  });

  let apiToken = $state(''),
    apiName = $state(''),
    apiDays = $state(90),
    apiGrants = $state<ApiScope[]>(['catalogue:read']);

  let error = $state(''),
    busy = $state(false),
    prefs = $state(untrack(() => readPreferences())),
    policy = $state(untrack(() => readPolicy())),
    deleteId = $state(''),
    resetOpen = $state(false),
    subtitleLanguagesText = $state(untrack(() => prefs.subtitleLanguages.join(', '))),
    policyLanguagesText = $state(untrack(() => policy?.subtitleLanguages.join(', ') ?? '')),
    portsText = $state(untrack(() => policy?.allowedProviderPorts.join(', ') ?? '')),
    allowlistText = $state(untrack(() => policy?.serverAllowlist.join('\n') ?? ''));
  const splitValues = (text: string, separator: string) =>
    text
      .split(separator)
      .map((value) => value.trim())
      .filter(Boolean);
  let editing = $state<{
    id: string;
    username: string;
    email: string;
    role: 'admin' | 'user';
    disabled: boolean;
    password: string;
    personalBitrateMbps: number;
    sharedBitrateMbps: number;
  } | null>(null);
  let initializedPage = untrack(() => location.key);
  const systemPreferences = $derived(data.section === 'policies' || data.section === 'activity' || data.section === 'developer');
  const ownsHome = $derived(!viewer?.access?.libraryOnly && data.capabilities?.homeProfiles === true);
  const fields = $derived.by(() => {
    if (!location.section) return [];
    switch (data.section) {
      case 'policies': return location.policy ? policyPages[location.policy].fields : [];
      case 'developer': return ['developerMode'];
      case 'account': return !location.accountView && ownsHome ? preferenceFields.account : [];
      case 'activity': return ['diagnosticLevel', 'diagnosticMaxSizeMiB', 'diagnosticMaxAgeDays'];
      case 'privacy': return viewer?.access?.libraryOnly ? ['shareDemand'] : preferenceFields.privacy;
      case 'playback': return viewer?.access?.libraryOnly ? ['sanitizeOddReadingPages'] : preferenceFields.playback;
      case 'notifications': return preferenceFields.notifications.filter(key => key === 'notificationLevel'
        ? data.allowNotificationSilencing : key === 'features' ? data.featurePermissions.richToasts : !viewer?.access?.libraryOnly);
      default: return preferenceFields[data.section as keyof typeof preferenceFields] ?? [];
    }
  });
  let saved = $state(untrack(() => JSON.stringify(selectSettings(systemPreferences ? policy ?? {} : prefs, fields))));

  const draft = $derived(selectSettings({
    ...(systemPreferences ? policy ?? {} : prefs),
    ...(data.section === 'playback' ? { subtitleLanguages: splitValues(subtitleLanguagesText, ',') } : {}),
    ...(data.section === 'policies' ? {
      subtitleLanguages: splitValues(policyLanguagesText, ','),
      allowedProviderPorts: splitValues(portsText, ',').map(Number),
      serverAllowlist: splitValues(allowlistText, '\n'),
    } : {}),
  }, fields));
  const dirty = $derived(canEditName ? displayName.trim() !== (viewer?.settings.profile?.displayName ?? '')
    : fields.length > 0 && JSON.stringify(draft) !== saved);
  $effect(() => {
    if (preview || !open || location.section !== 'seasonal-effects' || !viewer || !dirty) return;
    seasonalPreview.set({ userId: viewer.id, preferences: $state.snapshot(prefs.seasonalEffects) });
    return () => seasonalPreview.set(null);
  });
  function readPreferences() {
    const defaults = data.defaults;
    const settings = viewer?.settings;
    const preferences = structuredClone({
      ...defaults, ...settings,
      seasonalEffects: settings?.seasonalEffects ?? defaultSeasonalPreferences(),
      subtitleLanguages: settings?.subtitleLanguages ?? defaults.subtitleLanguages,
    });
    if (preferences.notificationLevel === 'silent') preferences.notificationLevel = null;
    const { notifications, ...visibility } = preferences.social;
    return {
      ...preferences, social: { ...visibility, audience: visibility.audience ?? defaults.social.audience },
      socialNotifications: Object.fromEntries(
        socialNotificationOptions.map(([kind]) => [kind, notifications?.[kind] !== false]),
      ) as NonNullable<typeof notifications>,
    };
  }
  function readPolicy() {
    const config = data.config ? structuredClone(data.config) : null;
    if (config?.notificationLevel === 'silent') config.notificationLevel = 'normal';
    return config;
  }
  const sourceLabels = { jellyfin: 'Jellyfin', tmdb: 'TMDB', trakt: 'Trakt' };
  const sourceOrders = metadataProviders.flatMap(first =>
    metadataProviders.filter(second => second !== first).map(second => [first, second,
      metadataProviders.find(third => third !== first && third !== second)!] satisfies [MetadataProviderName, MetadataProviderName, MetadataProviderName]));
  const metadataOptions = choices<string>([
    ['local-preferred', 'Coast default'], ['tmdb-only', 'TMDB snapshots only'],
    ...sourceOrders.map(order => [order.join(','), order.map(source => sourceLabels[source]).join(' → ')] as const),
  ], 'layers');
  const familyLabels = { details: 'Details and genres', artwork: 'Artwork', release: 'Release dates and airtimes' };
  function chooseSourceOrder(family: MetadataFamily, value: string) {
    if (!policy) return;
    const order = value === 'local-preferred' || value === 'tmdb-only' ? value
      : sourceOrders.find(sources => sources.join(',') === value);
    if (!order) return;
    const current = policy.metadataSource;
    const settings = typeof current === 'object' ? current : {details:current,artwork:current,release:current};
    policy.metadataSource = {...settings,[family]:order};
  }
  function restoreDraft() {
    displayName = viewer?.settings.profile?.displayName ?? '';
    prefs = readPreferences();
    policy = readPolicy();
    subtitleLanguagesText = prefs.subtitleLanguages.join(', ');
    policyLanguagesText = policy?.subtitleLanguages.join(', ') ?? '';
    portsText = policy?.allowedProviderPorts.join(', ') ?? '';
    allowlistText = policy?.serverAllowlist.join('\n') ?? '';
    saved = JSON.stringify(selectSettings(systemPreferences ? policy ?? {} : prefs, fields));
    error = '';
    apiToken = '';
  }

  function canLeave() {
    return !busy && (!dirty || window.confirm('Discard unsaved settings?'));
  }

  function closeSettings() {
    if (onclose) {
      if (canLeave()) onclose();
    } else {
      void goto('/library');
    }
  }

  function backSettings(event: MouseEvent) {
    const parent = headingLocation.parent;
    if (!parent || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const previous = page.state.settingsPreviousHref;
    if (!preview && previous && (page.state.mediaDetailDepth ?? 1) > 1 &&
        settingsPage(new URL(previous, settingsUrl)).key === settingsPage(new URL(parent, settingsUrl)).key) {
      if (canLeave()) void backMediaDetails();
    } else {
      void onsection(parent, { replace: true });
    }
  }

  beforeNavigate(({ cancel, to, shallow, willUnload }) => {
    if (preview || !open || !busy && !dirty) return;
    if (willUnload) { cancel(); return; }
    if (target && shallow) {
      const next = to && detailPanelHref(to.url, {});
      if (!next || settingsPage(new URL(next, settingsUrl)).key === location.key) return;
    } else if (to && settingsPage(to.url).key === location.key) return;
    if (!canLeave()) cancel();
  });
  const conflictOptions = $derived.by(() => {
    const options = choices<string>([['manual', 'Review each conflict'], ['coast', 'Prefer Coast']], 'refresh');
    for (const provider of data.providers) {
      if (!provider.enabled || ['tmdb', 'igdb'].includes(provider.provider) || provider.connection?.status !== 'connected') continue;
      const account = provider.connection.username ? ` · ${provider.connection.username}` : '';
      options.push({ id: provider.connection.id, label: `Prefer ${provider.name}${account}`, icon: 'link' });
    }
    if (!options.some(option => option.id === prefs.syncConflictWinner)) {
      options.push({ id: prefs.syncConflictWinner, label: 'Preferred account unavailable · review conflicts manually', icon: 'info' });
    }
    return options;
  });
  $effect(() => {
    // Background refreshes must not erase unsaved edits on the current page.
    if (location.key === initializedPage) return;
    initializedPage = location.key;
    resetOpen = false;
    untrack(restoreDraft);
  });
  async function saveDraft() {
    const submitted: Record<string, unknown> = $state.snapshot(draft);
    if ('features' in submitted) {
      const previous = JSON.parse(saved).features as FeatureChoices | undefined;
      const preferences: FeatureChoices = prefs.features ?? {};
      const changes = Object.fromEntries(featureDefinitions.filter(([key]) =>
        data.featurePermissions[key] && (data.section === 'notifications' ? key === 'richToasts' : key !== 'richToasts')
        && preferences[key] !== previous?.[key])
        .map(([key]) => [key, preferences[key]]));
      if (Object.keys(changes).length) submitted.features = changes;
      else delete submitted.features;
    }
    if (
      await save(
        systemPreferences ? 'settings/system' : 'settings',
        submitted,
        data.section === 'activity'
          ? 'Diagnostic logging updated. Changes are active now.'
          : data.section === 'policies'
            ? 'System policies saved. Changes are active now.'
            : data.section === 'developer'
              ? 'Developer settings saved.'
              : 'Preferences saved.'
      ) && mounted
    ) restoreDraft();
  }
  async function save(path: string, body: unknown, label = 'Saved.', method = 'POST') {
    if (busy) return false;
    busy = true;
    error = '';
    apiToken = '';
    try {
      await change(path, body, method);
      feedback.notify(label);
      return true;
    } catch (e) {
      error = message(e);
      return false;
    } finally {
      busy = false;
    }
  }
  async function resetPreferences() {
    if (busy) return;
    busy = true;
    try {
      const result = await change<{preferences: Record<string, unknown>}>('settings/reset', {});
      undoReset = Object.keys(result.preferences).length ? result.preferences : undefined;
      restoreDraft();
      resetOpen = false;
      feedback.notify('Personal preferences restored to installation defaults.');
    } catch (cause) { error = message(cause); }
    finally { busy = false; }
  }

  const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
  reportFailure(()=>error);
</script>

{#snippet saveControls()}
  <div class="save-controls">
    <p class="settings-field-help" role="status">{busy ? 'Saving…' : 'Unsaved changes'}</p>
    <Button size="segment" emphasis="subtle" disabled={busy} onclick={restoreDraft}>Discard changes</Button>
  </div>
{/snippet}

{#snippet editMember(member: typeof data.accounts.items[number])}
  {#if editing}
    {@const account = editing}
    <form class="stack" aria-label={`Edit ${account.username}`} onsubmit={async (event) => {
      event.preventDefault();
      if (!editing) return;
      const { email, role, disabled, password, id, personalBitrateMbps, sharedBitrateMbps } = editing;
      const patch = { email, role, disabled, personalBitrateMbps, sharedBitrateMbps,
        ...(password ? { password } : {}) };
      if (await save(`admin/users/${id}`, patch, 'Account updated.', 'PATCH')) editing = null;
    }}>
      <SettingsField label="Email (optional)">
        <input type="email" bind:value={account.email} maxlength="254" disabled={busy} />
      </SettingsField>
      <SettingsChoice label="Role" icon="shield" options={roles} bind:value={account.role} disabled={busy || account.id === viewer?.id} />
      <SettingsSwitch label="Disable Coast account" descriptionBelow bind:checked={account.disabled} disabled={busy || account.id === viewer?.id} />
      <SettingsField label="Personal stream limit (Mbps)">
        <input type="number" min="1" max="1000" bind:value={account.personalBitrateMbps} disabled={busy} />
      </SettingsField>
      <SettingsField label="Shared playback budget (Mbps)" hint="Managed profiles share this bandwidth equally. Playback links share one slot.">
        {#snippet children(help)}
          <input aria-describedby={help} type="number" min="1" max="1000" bind:value={account.sharedBitrateMbps} disabled={busy} />
        {/snippet}
      </SettingsField>
      {#if account.id !== viewer?.id}
        <SettingsField label="New Coast password" hint="Leave blank to keep the current sign-in method. Use at least 8 characters with uppercase, lowercase and a special character. Changing this keeps the Jellyfin password as it was.">
          {#snippet children(help)}
            <input aria-describedby={help} type="password" autocomplete="new-password" bind:value={account.password}
              minlength="8" maxlength="128" disabled={busy} />
          {/snippet}
        </SettingsField>
      {/if}
      <p class="settings-field-help">
        Role, access and password changes sign this account out on every device. Jellyfin role sync
        applies again at its next Jellyfin sign-in.
      </p>
      <div class="row">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save account'}</Button>
        <Button disabled={busy} onclick={() => editing = null}>Cancel</Button>
      </div>
    </form>
  {:else}
    <AuthSurface>
      <div class="menu-row settings-display-row">
        <AccountIdentity name={member.settings.profile?.displayName || member.username} avatar={member.settings.profile?.avatar}
          detail={member.email || member.username} />
      </div>
    </AuthSurface>
    <div class="row">
      <Button size="segment" onclick={() => {
        editing = { id: member.id, username: member.username, email: member.email ?? '', role: member.role,
          disabled: member.disabled, password: '',
          personalBitrateMbps: member.settings.personalBitrateMbps ?? data.config?.maxBitrateMbps ?? 120,
          sharedBitrateMbps: member.settings.sharedBitrateMbps ?? 20 };
      }}>Edit account</Button>
      {#if member.id !== viewer?.id}
        <Button size="segment" emphasis="subtle" danger onclick={() => { error = ''; deleteId = member.id; }}>Delete account</Button>
      {/if}
    </div>
  {/if}
{/snippet}

<svelte:head>{#if open && !preview}<title>{location.title} · Coast</title>{/if}</svelte:head>
<SettingsSidebar {open} label={location.quick ? 'Quick access' : location.admin ? 'Admin' : 'Settings'} onclose={closeSettings} {onclosed}
  dashboard={dashboardOpen ? analyticsDashboard : undefined} fullBackdrop={personalising || dashboardOpen || referenceOpen}>
  {#snippet children(previewDock)}
    {#if referenceOpen}
      {#await loadReferenceEditor()}
        {@render sidebarPage(loadingSection)}
      {:then { default: ReferenceEditor }}
        <ReferenceEditor url={settingsUrl} {previewDock} backHref={location.parent ?? '/settings/developer'} onback={backSettings} navigate={onsection} />
      {:catch}
        {@render sidebarPage(failedSection)}
      {/await}
    {:else if personalising}
      {#if LoadedCardEditor}
        {@render personalisePage(LoadedCardEditor, previewDock)}
      {:else}
        {#await loadCardEditor()}
          {@render sidebarPage(loadingSection)}
        {:then { default: PreviewCardEditor }}
          {@render personalisePage(PreviewCardEditor, previewDock)}
        {:catch}
          {@render sidebarPage(failedSection)}
        {/await}
      {/if}
    {:else}
      {@render sidebarPage(settingsContent)}
    {/if}
  {/snippet}
</SettingsSidebar>

{#snippet analyticsDashboard()}
  {#await loadAnalytics()}
    <div class="dashboard-status" role="status"><span class="sr-only">Loading activity</span></div>
  {:then { default: Dashboard }}
    <Dashboard url={settingsUrl} admin={location.admin} onnavigate={onsection} onback={backAnalytics} />
  {:catch}
    {@const back = headingLocation.parent ?? location.home}
    <div role="alert" class="settings-content">Analytics could not load.
      <Button href={back} onclick={event => { event.preventDefault(); backAnalytics(back); }}>Back</Button>
    </div>
  {/await}
{/snippet}

{#snippet personalisePage(Editor: CardEditor, previewDock: HTMLDivElement | undefined)}
  <Editor inSidebar {previewDock} backHref={location.parent} onback={backSettings} initialLayouts={viewer?.settings.cardLayouts}
    save={preview ? undefined : saveCardLayout} />
{/snippet}

{#snippet sidebarPage(content: typeof settingsContent)}
  <SettingsOverview location={headingLocation} onclose={closeSettings} onback={backSettings}
    appearanceNote={viewer?.settings.liquidGlass === false ? 'Standard' : 'Liquid glass'}
    privacyNote={audiencesOptions.find(option => option.id === (viewer?.settings.social?.audience ?? 'friends'))?.label ?? 'Friends'}
    {quickAccount} {showAnalytics} {showAdmin}
    libraryOnly={viewer?.access?.libraryOnly === true}
    {returnFromPersonalise}
    saveForm={location.section && (fields.length || canEditName) ? draftForm : undefined} {busy} {dirty}
    footer={dirty ? saveControls : undefined}
    {dialogs}>
    {@render content()}
  </SettingsOverview>
{/snippet}
{#snippet loadingSection()}
  <p class="settings-field-help" role="status">Loading settings…</p>
{/snippet}
{#snippet failedSection()}
  <p class="settings-field-help" role="alert">Could not load this section. Reload Coast to try again.</p>
{/snippet}
{#snippet demandSharing()}
  <SettingsGroup inline label="Sharing with administrators" disabled={busy}>
    <SettingsSwitch label="Share missing titles and requests" icon="share" descriptionBelow bind:checked={prefs.shareDemand}
      description="Let administrators see which titles you need and the status of your requests." />
  </SettingsGroup>
{/snippet}
{#snippet pageLink(label: string, href: string, icon: IconName, note?: string)}
  <a class="menu-row" {href}>
    <Icon name={icon} size={16} /><span class="page-link-label">{label}</span>
    {#if note}<span class="menu-row-note">{note}</span>{/if}
    <span class="menu-chevron"><Icon name="right" size={16} /></span>
  </a>
{/snippet}
{#snippet settingsContent()}
  <section class="settings-main" aria-label={titles[data.section]}>
      {#if analyticsSectionOpen}
        <AuthSurface>
          {#each Object.entries(analyticsViews) as [name, label]}
            {#if name !== 'title'}{@render pageLink(label, analyticsHref(settingsUrl, location.admin, { report: name }, true), 'list')}{/if}
          {/each}
        </AuthSurface>
        {#if location.admin}<AuthSurface>{@render pageLink('Analytics collection', '/settings/analytics-policy', 'shield')}</AuthSurface>{/if}
      {:else if data.section === 'analytics-policy' && canViewAnalytics(viewer) && collectionPolicy}
        {#await loadAnalyticsPolicy() then { default: Policy }}<Policy policy={collectionPolicy}/>{:catch}{@render failedSection()}{/await}
      {:else if data.section === 'features'}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          {#if featureGroups.length}
            {#each featureGroups as group (group.label)}
              <SettingsGroup inline label={group.label} disabled={busy}>
                {#each group.rows as [key, title, description] (key)}
                  <SettingsSwitch label={title} icon={featureIcons[key]} {description} descriptionBelow checked={featurePreferenceEnabled(key, prefs.features)}
                    onchange={checked => { prefs.features = { ...prefs.features, [key]: checked }; }} />
                {/each}
              </SettingsGroup>
            {/each}
          {:else}
            <p class="settings-field-help">There are no optional features available for your account.</p>
          {/if}
        </form>
      {:else if data.section === 'collection'}
        <form id={draftForm}
          class="settings-sections form-width"
          onsubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          <p class="settings-field-help">Explicitly collected items always stay in Collection. These rules only control automatic membership.</p>
          {#each collectionCategories.filter((category) => categoryEnabled({ ...data, features: page.data.capabilities }, category.value)) as category}
            <SettingsGroup label={category.label} icon={sharingMedia[category.value].icon} disabled={busy}>
              {#each collectionRules.filter((rule) => !['book', 'comic'].includes(category.value) || rule.value !== 'queue') as rule}
                <SettingsSwitch label={rule.label} descriptionBelow
                  bind:checked={prefs.collection[category.value][rule.value]} />
              {/each}
            </SettingsGroup>
          {/each}
        </form>
      {:else if data.section === 'privacy'}
        <form id={draftForm}
          class="settings-sections form-width"
          onsubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          {#if !viewer?.access?.libraryOnly}
            <SettingsGroup inline label="Profile visibility" disabled={busy}>
              <SettingsChoice label="Profile audience" icon="user" options={audiencesOptions} bind:value={prefs.social.audience}
                hint="A private profile is hidden from everyone else." />
            </SettingsGroup>
            <SettingsGroup label="Section visibility" icon="list" disabled={busy}
              description="Choose who can see each part of your profile.">
              {#each socialSections as section (section)}
                <SettingsChoice label={section[0].toUpperCase() + section.slice(1)} icon={socialSectionIcons[section]} options={profileAudiences}
                  value={prefs.social.sections?.[section] ?? 'default'}
                  onchange={value => {
                    prefs.social = {
                      ...prefs.social,
                      sections: { ...prefs.social.sections, [section]: value === 'default' ? undefined : value },
                    };
                  }} />
              {/each}
            </SettingsGroup>
            <SettingsGroup label="Sharing by medium" icon="share" disabled={busy}>
              {#each socialCategories.filter(category => categoryEnabled({ ...data, features: page.data.capabilities }, category)) as category (category)}
                <SettingsChoice label={sharingMedia[category].label} icon={sharingMedia[category].icon} options={categoryAudiences}
                  value={prefs.social.categories?.[category] ?? 'public'}
                  onchange={value => {
                    prefs.social = { ...prefs.social, categories: { ...prefs.social.categories, [category]: value } };
                  }} />
              {/each}
            </SettingsGroup>
            <GlassSeparator />
          {/if}
          {@render demandSharing()}
        </form>
      {:else if data.section === 'appearance'}<form id={draftForm}
          class="settings-sections form-width"
          onsubmit={(e) => {
            e.preventDefault();
            void saveDraft();
          }}
        >
          <SettingsGroup inline label="Display" disabled={busy}>
            <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={prefs.liquidGlass}
              description="Use glass effects where supported. Turning this off uses a simpler blur." />
            <SettingsSwitch label="Full-width content" icon="fullscreen" descriptionBelow bind:checked={prefs.fullWidth}
              description="Let browsing and library content fill the available width." />
          </SettingsGroup>
          <SettingsGroup inline label="Media cards" disabled={busy}>
            <SettingsSwitch label="Black and white for unavailable titles" icon="image" descriptionBelow bind:checked={prefs.monochromeMissing}
              description="Show artwork in black and white when there’s nothing to play or open." />
            {#if data.capabilities?.cardLayouts}
              <AuthSurface>{@render pageLink('Personalise', personaliseSettings, 'settings05')}</AuthSurface>
            {/if}
          </SettingsGroup>
          <AuthSurface>{@render pageLink('Seasonal effects', '/settings/seasonal-effects', 'sparkle')}</AuthSurface>
        </form>
      {:else if data.section === 'seasonal-effects'}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          {#await loadSeasonalControls()}
            {@render loadingSection()}
          {:then { default: SeasonalEffectsSettings }}
            <SeasonalEffectsSettings value={prefs.seasonalEffects} disabled={busy} onchange={value => prefs.seasonalEffects = value}
              onreset={preview ? undefined : () => window.dispatchEvent(new Event('coast:reset-seasonal-buildup'))} />
          {:catch}
            {@render failedSection()}
          {/await}
        </form>
      {:else if data.section === 'language'}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          <SettingsGroup inline label="Titles" disabled={busy}>
            <SettingsSwitch label="Prefer original titles" icon="uppercase" descriptionBelow bind:checked={prefs.originalTitles}
              description="Show a film or show’s original title when available." />
          </SettingsGroup>
          <SettingsGroup inline label="Regional metadata" disabled={busy}>
            <SettingsChoice icon="discover" label="Region" options={regions.some(option => option.id === prefs.region)
              ? regions : [...regions, { id: prefs.region, label: prefs.region, icon: 'discover' }]} bind:value={prefs.region}
              hint="Used for regional details such as age ratings." />
          </SettingsGroup>
        </form>
      {:else if data.section === 'notifications'}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          <SettingsGroup inline label="Notification display" disabled={busy}>
            <SettingsChoice icon="clock" disabled={busy || !data.allowNotificationSilencing} label="Notification duration"
              options={personalNotifications} value={prefs.notificationLevel ?? 'default'}
              hint="Important notices stay visible until dismissed."
              onchange={value => prefs.notificationLevel = value === 'default' ? null : value} />
            {#if data.featurePermissions.richToasts}
              <SettingsSwitch label="Rich notifications" icon="bell" descriptionBelow
                description="Show artwork and glass in on-screen notifications."
                checked={featurePreferenceEnabled('richToasts', prefs.features)}
                onchange={checked => { prefs.features = { ...prefs.features, richToasts: checked }; }} />
            {/if}
          </SettingsGroup>
          {#if !viewer?.access?.libraryOnly}
            <SettingsGroup inline label="Social notifications" disabled={busy} description="Incoming friend requests appear in Friends.">
              {#each socialNotificationOptions as [kind, label, icon] (kind)}
                <SettingsSwitch {label} {icon} descriptionBelow
                  checked={prefs.socialNotifications[kind] !== false}
                  onchange={checked => prefs.socialNotifications[kind] = checked} />
              {/each}
            </SettingsGroup>
          {/if}
        </form>
      {:else if data.section === 'playback'}<form id={draftForm}
          class="settings-sections form-width"
          onsubmit={(e) => {
            e.preventDefault();
            void saveDraft();
          }}
        >
          {#if !viewer?.access?.libraryOnly}
            <SettingsGroup inline label="Autoplay" disabled={busy}>
              <SettingsSwitch label="Play next automatically" icon="play" descriptionBelow bind:checked={prefs.autoplayNext}
                description="Start the next episode or movie after the countdown." />
              <SettingsField label="Countdown (seconds)" hint="Choose 1–120 seconds before the next title starts.">
                {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="120" step="1" required disabled={!prefs.autoplayNext} bind:value={prefs.autoplayCountdownSeconds} />{/snippet}
              </SettingsField>
            </SettingsGroup>
            <SettingsGroup inline label="Audio" disabled={busy}>
              <SettingsSwitch label="Prefer original audio" icon="volume" descriptionBelow bind:checked={prefs.preferOriginalAudio}
                description="Use original-language audio when available. Otherwise, use the default audio with your preferred subtitles, if available." />
            </SettingsGroup>
            <SettingsGroup inline label="Subtitles" disabled={busy}>
              <SettingsSwitch label="Always enable subtitles" icon="subtitles" descriptionBelow bind:checked={prefs.subtitlesAlways}
                description="Use your preferred track or the first available track. Turn this off to use the installation default." />
              <SettingsField label="Preferred subtitle languages" hint="Language codes in preference order, separated by commas.">
                {#snippet children(help)}<input aria-describedby={help} bind:value={subtitleLanguagesText} placeholder="en, fr" />{/snippet}
              </SettingsField>
              <SettingsSwitch label="Ask about subtitles before playback" icon="subtitles" descriptionBelow bind:checked={prefs.subtitlePrompt}
                description="Choose a subtitle track when one is available." />
            </SettingsGroup>
            {#if data.experimentalMusic}
              <SettingsGroup inline label="Music listening" disabled={busy}>
                <SettingsField label="Minimum played to count a listen (%)" hint="Coast applies this percentage when a song starts playing.">
                  {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="100" step="1" bind:value={prefs.listenThreshold} />{/snippet}
                </SettingsField>
              </SettingsGroup>
            {/if}
            <p class="settings-field-help">
              Quality and delivery follow the administrator’s server policy. You can choose an
              available edition on a title’s details page.
            </p>
          {/if}
          <SettingsGroup inline label="Comic reader" disabled={busy}>
            <SettingsSwitch label="Drop the unmatched final comic page" icon="library" descriptionBelow bind:checked={prefs.sanitizeOddReadingPages}
              description="When splitting spreads leaves an unmatched final page, drop it. Turn this off to keep every page and add blank pages as needed." />
          </SettingsGroup>
        </form>

        {#if !viewer?.access?.libraryOnly}
          <AuthSurface>{@render pageLink('Playback invitations', '/settings/playback-invitations', 'share')}</AuthSurface>
        {/if}
      {:else if data.section === 'playback-invitations'}
        {#if data.playbackLinks.length}
          <SettingsGroup inline label="Your invitations">
            {#each data.playbackLinks as link}
              <div class="panel spread glass" use:liquidGlass>
                <div>
                  <a href={`/share?id=${link.id}`}>Open invitation</a>

                  <p class="small muted">
                    {link.revokedAt
                      ? 'Revoked'
                      : new Date(link.expiresAt) <= new Date() ? 'Expired' : link.claimedAt ? 'Opened' : 'Available'} · {link.together ? 'Together' : 'Single item'} · {new Date(link.expiresAt).toLocaleString()}
                  </p>
                </div>

                <Button emphasis="subtle" class="inset-row-action"
                  disabled={busy || !!link.revokedAt}
                  onclick={async () => {
                    if (busy) return;

                    busy = true;

                    try {
                      await change(`sharing/${link.id}`, undefined, 'DELETE');
                      await refreshRouteDependencies(['settings']);
                    } catch(cause) {
                      error = message(cause);
                    } finally {
                      busy = false;
                    }
                  }}
                >Revoke</Button>
              </div>
            {/each}
          </SettingsGroup>
        {/if}
        {#if !data.playbackLinks.length}<p class="settings-field-help">You have no playback invitations.</p>{/if}
      {:else if data.section === 'api'}
        <div class="settings-sections form-width">
          <AuthSurface>
            <div class="menu-row"><Icon name="key" size={16} /><span>Active tokens</span>
              <span class="menu-row-note account-note">{data.apiActivity?.tokens ?? 0}</span></div>
            <div class="menu-row"><Icon name="link" size={16} /><span>Active webhooks</span>
              <span class="menu-row-note account-note">{data.apiActivity?.webhooks ?? 0}</span></div>
          </AuthSurface>
          <SettingsGroup label="Create an API token" icon="key">
            <form
              class="stack"
              onsubmit={async (event) => {
                event.preventDefault();

                if (busy) return;

                busy = true;
                error = '';
                apiToken = '';

                try {
                  const result = await change<{ token: string }>('settings/tokens', { name: apiName, scopes: apiGrants, days: apiDays });

                  apiToken = result.token;
                  apiName = '';
                } catch(cause) {
                  error = message(cause);
                } finally {
                  busy = false;
                }
              }}
            >
              <SettingsField label="Token name">
                <input required maxlength="60" bind:value={apiName} />
              </SettingsField>
              <SettingsField label="Expires after (days)">
                <input type="number" min="1" max="365" required bind:value={apiDays} />
              </SettingsField>
              <fieldset class="stack api-permissions">
                <legend>Permissions</legend>
                {#each apiScopes as scope (scope)}
                  <SettingsSwitch label={apiScopeLabels[scope]} descriptionBelow checked={apiGrants.includes(scope)}
                    onchange={checked => { apiGrants = checked ? [...apiGrants, scope] : apiGrants.filter(grant => grant !== scope); }} />
                {/each}
              </fieldset>

              <Button
                type="submit"
                disabled={busy || !apiGrants.length || page.data.capabilities?.api === false}
              >Create token</Button>
            </form>
          </SettingsGroup>

          {#if apiToken}
            <div class="stack">
              <p role="status">Copy this token now. It will not be shown again.</p>

              <SettingsField label="API token" stacked>
                <input
                  readonly
                  autocomplete="off"
                  spellcheck={false}
                  value={apiToken}
                  onclick={(event) => event.currentTarget.select()}
                />
              </SettingsField>

              <div><Button size="segment" onclick={() => apiToken = ''}>Hide</Button></div>
            </div>
          {/if}

          <SettingsGroup inline label="Manage tokens">
            {#each data.apiTokens as token (token.id)}
              <div class="panel stack glass" use:liquidGlass>
                <div class="spread">
                  <strong>{token.name}</strong>

                  <Button
                    emphasis="subtle"
                    danger
                    disabled={busy || !!token.revokedAt}
                    onclick={async () => {
                      if (busy) return;

                      busy = true;
                      error = '';

                      try {
                        await change(`settings/tokens/${token.id}`, {}, 'DELETE');
                      } catch(cause) {
                        error = message(cause);
                      } finally {
                        busy = false;
                      }
                    }}
                  >{token.revokedAt ? 'Revoked' : 'Revoke'}</Button>
                </div>

                <p class="small muted">{token.scopes.join(', ')} · Expires {new Date(token.expiresAt).toLocaleDateString()}</p>
              </div>
            {:else}<p class="settings-field-help">No API tokens yet.</p>
            {/each}
          </SettingsGroup>

          <p class="settings-field-help">
            Use Bearer authentication at /api/public/v1.

            <a
              href="/api/public/v1/openapi.json"
              target="_blank"
              rel="noopener"
            >OpenAPI reference</a>

            covers the endpoints.
          </p>
        </div>
      {:else if data.section === 'account'}
        <div class="settings-sections form-width">
          {#if location.accountView === 'profile'}
            <AuthSurface>
              <div class="menu-row">
                <AccountIdentity {...identity} detail={viewer?.role === 'admin' ? 'Administrator' : 'Coast account'} />
              </div>
              <div class="menu-row"><Icon name="atSign" size={16} /><span>Username</span>
                <span class="menu-row-note account-note">{viewer?.username}</span></div>
              <div class="menu-row"><Icon name="user" size={16} /><span>Email</span>
                <span class="menu-row-note account-note">{viewer?.email ?? 'No email address'}</span></div>
              {#if viewer && !viewer.access?.libraryOnly}
                <a class="menu-row" href={profilePath(viewer.username)}>
                  <Icon name="userCheck" size={16} /><span>Profile</span><span class="menu-chevron"><Icon name="right" size={16} /></span>
                </a>
              {/if}
            </AuthSurface>
            {#if canEditName}
              <form id={draftForm} class="stack" onsubmit={async event=>{
                event.preventDefault();
                if (await save('profile', { action: 'display-name', displayName }, 'Display name saved.')) restoreDraft();
              }}>
                <AuthSurface>
                  <InlineField label="Display name">
                    <Icon name="user" size={16} />
                    <input aria-label="Display name" bind:value={displayName} placeholder="Display name"
                      maxlength="60" autocomplete="nickname" disabled={busy} />
                  </InlineField>
                </AuthSurface>
              </form>
            {/if}
          {:else if location.accountView === 'security'}
          <SettingsGroup inline label="Coast password">
            {#if data.hasLocalPassword}
              <form
                class="stack"
                onsubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (busy) return;
                  busy = true;
                  error = '';
                  try {
                    await change('settings/password', values(form));
                    form.reset();
                    busy = false;
                    await goto('/login?passwordChanged=1', {
                      refreshAll: true,
                    });
                  } catch (e) {
                    error = message(e);
                  } finally {
                    busy = false;
                  }
                }}
              >

                <SettingsField label="Current password">
                  <input type="password" name="currentPassword" autocomplete="current-password" required />
                </SettingsField>
                <SettingsField label="New password" hint="Use at least 8 characters with uppercase, lowercase and a special character. Changing your password signs you out on every device and revokes your API tokens.">
                  {#snippet children(help)}<input aria-describedby={help} type="password" name="password" autocomplete="new-password" minlength="8" required />{/snippet}
                </SettingsField>
                <Button type="submit" disabled={busy}>Update password</Button>
              </form>
            {:else}
              <p class="settings-field-help">Ask an administrator to set your Coast password before using local sign-in.</p>
            {/if}
          </SettingsGroup>
          {:else if location.accountView === 'invites'}
            {#await loadMemberInvites()}{@render loadingSection()}
            {:then { default: MemberInvites }}<MemberInvites standalone />
            {:catch}{@render failedSection()}{/await}
          {:else if location.accountView === 'advanced'}
            {#if !viewer?.access?.libraryOnly}
              <AuthSurface>{@render pageLink('API access', '/settings/api', 'key')}</AuthSurface>
            {/if}
          <SettingsGroup inline label="Restore preferences">
            <div class="settings-control">
              <div class="row">
                <Button disabled={busy} onclick={() => {
                  error = '';
                  resetOpen = true;
                }}>Restore defaults…</Button>
                {#if undoReset}<Button disabled={busy} onclick={async () => {
                  if (await save('settings/undo-reset', undoReset, 'Preference restore undone.')) {
                    undoReset = undefined;
                    restoreDraft();
                  }
                }}>Undo restore</Button>{/if}
              </div>
              <p class="settings-field-help">Reset appearance, notifications, playback and conflict resolution to the installation defaults. Your profile, tracking data and linked accounts stay in place.</p>
            </div>
            {#if resetOpen}{@render resetConfirmation()}{/if}
          </SettingsGroup>
          {:else if location.accountView === 'about'}
          <SettingsGroup inline label="Installation">
            <p class="settings-field-help">
              Coast 0.1.0 · AGPL-3.0-only<br />Your installation owns your tracking data. No
              telemetry is sent to Coast developers.
            </p>
            <p class="settings-field-help">
              Metadata supplied by TMDB when configured. This product is not endorsed or certified
              by TMDB.
            </p>
          </SettingsGroup>
          {:else}
            <AuthSurface>
              {@render pageLink(accountPages.profile.label, '/settings/account?view=profile', accountPages.profile.icon, viewer?.username)}
              {@render pageLink(accountPages.security.label, '/settings/account?view=security', accountPages.security.icon)}
              {#if viewer?.access?.libraryOnly && data.initialImports}
                {@render pageLink('Initial imports', '/onboarding?step=imports&view=background', 'history')}
              {/if}
              {#if ownsHome}
                {@render pageLink('Home profiles', '/home-profiles?manage=1', 'friends')}
              {/if}
              {#if viewer?.role === 'admin' && !viewer.access?.libraryOnly}
                {@render pageLink('Invitations', '/settings/users?view=invites', 'ticket')}
              {:else}
                {@render pageLink(accountPages.invites.label, '/settings/account?view=invites', accountPages.invites.icon)}
              {/if}
              {@render pageLink(accountPages.advanced.label, '/settings/account?view=advanced', accountPages.advanced.icon)}
              {@render pageLink(accountPages.about.label, '/settings/account?view=about', accountPages.about.icon)}
            </AuthSurface>
            {#if ownsHome}
              <form id={draftForm} onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
                <SettingsGroup inline label="Signing in" disabled={busy}>
                  <SettingsSwitch label="Skip the profile picker" icon="user" descriptionBelow bind:checked={prefs.skipSingleProfilePicker}
                    description="Open your profile straight away when it’s the only one in your home. Switch profile still opens the picker." />
                </SettingsGroup>
              </form>
            {/if}
          {/if}
        </div>
      {:else if data.section === 'connections'}
        {#if location.service}
          {#if connection}
            {#await loadConnections()}{@render loadingSection()}
            {:then { default: ConnectionCard }}
              <ConnectionCard provider={connection} standalone {dynamicCollectionExports} sources={linkedJellyfinSources} />
            {:catch}{@render failedSection()}{/await}
          {:else}
            <p class="settings-field-help">This connection is no longer available.</p>
          {/if}
        {:else}
          <div class="settings-sections form-width">
            <SettingsGroup inline label="Linked services">
              {#each connectionProviders as provider (provider.id)}
                {@const href = connectionPageHref(provider.id)}
                {@const note = provider.connection?.status === 'connected' ? provider.connection.username || 'Connected'
                  : provider.provider === 'seerr' ? 'Via Jellyfin' : provider.provider === 'comic-vine' ? 'Metadata' : 'Not connected'}
                {#if provider.provider === 'jellyfin' || provider.provider === 'trakt' || provider.provider === 'seerr' || provider.provider === 'steam'}
                  <ServiceHeader provider={provider.provider} {note} {href} activateLabel={provider.name} />
                {:else}
                  <AuthSurface>{@render pageLink(provider.name, href, 'library', note)}</AuthSurface>
                {/if}
              {:else}
                <p class="settings-field-help">No linked services are available yet.</p>
                {#if viewer?.role === 'admin'}
                  <AuthSurface>{@render pageLink('Add an integration', '/settings/integrations', 'server')}</AuthSurface>
                {/if}
              {/each}
            </SettingsGroup>
            <GlassSeparator />
            <SettingsGroup inline label="Sync settings">
              <AuthSurface>
                {@render pageLink('Sync & history', '/settings/sync', 'refresh')}
                {#if data.initialImports}{@render pageLink('Initial imports', '/onboarding?step=imports&view=background', 'history')}{/if}
              </AuthSurface>
            </SettingsGroup>
          </div>
        {/if}
      {:else if data.section === 'sync'}
          <form id={draftForm}
            class="settings-sections form-width"
            onsubmit={(event) => {
              event.preventDefault();
              void saveDraft();
            }}
          >
            <SettingsGroup inline label="Conflict resolution" disabled={busy}>
              <AuthSurface>
                {@render pageLink('Sync conflicts', '/settings/pending', 'refresh')}
              </AuthSurface>
              <SettingsChoice icon="refresh" label="Preferred account" options={conflictOptions} bind:value={prefs.syncConflictWinner}
                hint="Use this account’s value automatically when Coast can verify it. Other conflicts go to review." />
            </SettingsGroup>
            <SettingsGroup inline label="Watch history" disabled={busy}>
              <SettingsSwitch label="Clear watch history when marking unwatched" icon="history" descriptionBelow bind:checked={prefs.clearPlaysOnUnwatch} disabled={busy}
                description="Remove every watch for that title from Coast and sync the removals to linked accounts that allow it." />
            </SettingsGroup>
          </form>
      {:else if data.section === 'jobs'}
        {#await loadJobs()}{@render loadingSection()}
        {:then { default: JobsSettings }}
          <JobsSettings commands={data.taskCommands} tasteJob={data.tasteJob} timing={data.jobTiming}
            providers={data.providers} actions={data.actions} />
        {:catch}{@render failedSection()}{/await}
      {:else if data.section === 'backups' && data.backups}
        {#await loadBackups()}{@render loadingSection()}
        {:then { default: BackupSettings }}{#if data.backups}<BackupSettings initial={data.backups} />{/if}
        {:catch}{@render failedSection()}{/await}
      {:else if data.section === 'benchmarks' && data.benchmarks}
        {#await loadBenchmarks()}{@render loadingSection()}
        {:then { default: BenchmarkSettings }}{#if data.benchmarks}<BenchmarkSettings history={data.benchmarks} />{/if}
        {:catch}{@render failedSection()}{/await}
      {:else if data.section === 'pending'}
        <div class="stack">
          <AuthSurface>
            <div class="menu-row"><Icon name="refresh" size={16} /><span>Pending conflicts</span>
              <span class="menu-row-note account-note">{data.conflicts.length}</span></div>
            <a href="/settings/sync" class="menu-row">
              <Icon name="sliders" size={16} /><span>Change preferred account</span>
              <span class="menu-chevron"><Icon name="right" size={16} /></span>
            </a>
          </AuthSurface>
          <ConflictList conflicts={data.conflicts} />
        </div>
      {:else if data.section === 'admin' && data.demandQuery !== null}
        {#await loadDemand()}{@render loadingSection()}
        {:then { default: AdminDemand }}<AdminDemand query={data.demandQuery} />
        {:catch}{@render failedSection()}{/await}
      {:else if data.section === 'admin'}<div class="settings-sections">
          {#if location.adminView === 'requests'}
          <SettingsGroup inline label="Pending requests">
            {#if data.requests.filter((r) => r.request.state === 'pending').length}<div
                class="overflow"
              >
                <table class="table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>User</th>
                      <th>Destination</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {#each data.requests.filter((r) => r.request.state === 'pending') as r}
                      <tr>
                        <td>{r.title}</td>
                        <td>{r.username}</td>
                        <td>{r.destination}</td>

                        <td>
                          {#if r.blocked}
                            <span class="quiet">{r.blocked}</span>
                          {:else}
                          <div class="row">
                            <Button emphasis="subtle" class="inset-row-action"
                              disabled={busy}
                              onclick={() =>
                                save(
                                  `requests/${r.request.id}`,
                                  { action: 'approve' },
                                  'Approval queued.'
                                )}>Approve</Button
                            ><Button
                              emphasis="subtle"
                              disabled={busy}
                              onclick={() =>
                                save(
                                  `requests/${r.request.id}`,
                                  { action: 'decline' },
                                  'Decline queued.'
                                )}>Decline</Button
                            >
                          </div>
                          {/if}
                        </td
                        ></tr
                      >{/each}</tbody
                  >
                </table>
              </div>{:else}<p class="settings-field-help">No requests need attention.</p>{/if}
          </SettingsGroup>
          {:else if location.adminView === 'failed'}
          <SettingsGroup inline label="Jobs needing attention">
            <QueueList
              actions={data.actions.filter((a) => a.state === 'failed')}
              emptyTitle="No failed jobs"
              emptyDescription="Jobs that need attention will appear here."
            />
          </SettingsGroup>
          {:else if location.adminView === 'announcements'}
          <SettingsGroup inline label="Send a notice">
            <form
              class="stack form-width"
              onsubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  body = values(form);
                if (
                  await save(
                    'notifications/broadcast',
                    { ...body, level: noticePresentation, locked: body.locked === 'on' },
                    'Notice delivered.'
                  )
                ) {
                  form.reset();
                  noticePresentation = 'normal';
                }
              }}
            >
              <SettingsField label="Title"><input name="title" required maxlength="160" /></SettingsField>
              <SettingsField label="Message" stacked><textarea name="body" rows="3" maxlength="2000"></textarea></SettingsField>
              <SettingsChoice label="Notification duration" icon="clock" options={notificationOptions} bind:value={noticePresentation} />
              <SettingsSwitch name="locked" label="Mark as important" icon="bell" descriptionBelow
                description="Keep this notice visible until each recipient dismisses it." />
              <Button type="submit" disabled={busy}>Send notice</Button>
            </form>
          </SettingsGroup>
          {:else}
          <SettingsGroup inline label="Installation health">
            <AuthSurface>
              <div class="menu-row settings-display-row">
                <Icon name="server" />
                <span class="menu-row-copy">
                  <span>Database</span>
                  {#if data.health}<small>{data.health.database.latencyMs} ms response</small>{/if}
                </span>
                <span class="menu-row-note"><span class="text-accent health-status">{data.health?.database.status ?? 'Unknown'}</span></span>
              </div>
              <div class="menu-row settings-display-row">
                <Icon name="clock" />
                <span class="menu-row-copy">
                  <span>External actions</span>
                  <small>{data.health?.actions.find(action => action.state === 'failed')?.count ?? 0} need attention</small>
                </span>
                <span class="menu-row-note">{data.health?.actions.find(action => action.state === 'pending')?.count ?? 0} pending</span>
              </div>
              <div class="menu-row settings-display-row">
                <Icon name="shield" />
                <span class="menu-row-copy"><span>Private by default</span><small>Your installation, your data</small></span>
                <span class="menu-row-note">No telemetry</span>
              </div>
            </AuthSurface>
          </SettingsGroup>
          <SettingsGroup label="Integration health" icon="link">
            <AuthSurface>
              <a class="menu-row" href="/settings/integrations"><Icon name="server" size={16} />Manage integrations<span class="menu-chevron"><Icon name="right" size={16} /></span></a>
            </AuthSurface>
            {#if data.providerHealth.length}
              <AuthSurface>
                {#each data.providerHealth as provider (provider.id)}
                  <div class="menu-row settings-display-row">
                    <span class="menu-row-copy">{provider.name}</span>
                    <span class="menu-row-note">{provider.configured ? 'Configured' : 'Needs setup'}</span>
                  </div>
                {/each}
              </AuthSurface>
            {:else}
              <p class="settings-field-help">No services are connected yet. You can still track titles in Coast.</p>
            {/if}
          </SettingsGroup>
            <GlassSeparator />
            <SettingsGroup inline label="Review & manage">
              <AuthSurface>
                {@render pageLink('Missing titles', '/settings/admin?demand=1', 'library')}
                {@render pageLink(adminOverviewPages.requests.label, '/settings/admin?view=requests', adminOverviewPages.requests.icon,
                  String(data.pendingRequests))}
                {@render pageLink(adminOverviewPages.failed.label, '/settings/admin?view=failed', adminOverviewPages.failed.icon,
                  String(data.health?.actions.find(action => action.state === 'failed')?.count ?? 0))}
                {@render pageLink(adminOverviewPages.announcements.label, '/settings/admin?view=announcements', adminOverviewPages.announcements.icon)}
              </AuthSurface>
            </SettingsGroup>
          {/if}
        </div>
      {:else if data.section === 'integrations'}
        {#if data.unmatchedCatalogue}
          <UnmatchedCatalogueItems data={data.unmatchedCatalogue} source={location.reviewSource} />
        {:else if location.review === 'catalogue-review'}
          <AuthSurface>
            {@render pageLink('Unmatched Jellyfin items', '/settings/integrations?view=unmatched', 'jellyfin')}
            {@render pageLink('Unmatched Trakt items', '/settings/integrations?view=unmatched-trakt', 'trakt')}
          </AuthSurface>
        {:else}
          <div class="settings-sections">
            {#await loadIntegrations()}{@render loadingSection()}
            {:then { default: IntegrationSettings }}
              <IntegrationSettings editId={location.integration} onreturn={() => onsection('/settings/integrations', { replace: true })}
                providers={data.providers} experimentalGaming={data.integrationMedia.gaming} experimentalComics={data.integrationMedia.comics} />
            {:catch}{@render failedSection()}{/await}
            {#if !location.integration}
              <AuthSurface>{@render pageLink('Catalogue review', '/settings/integrations?view=catalogue-review', 'library')}</AuthSurface>
            {/if}
          </div>
        {/if}
      {:else if data.section === 'users'}<div class="settings-sections">
          {#if data.usersTab!=='users'}
            {#await loadInvites()}{@render loadingSection()}
            {:then { default: AdminInviteSettings }}
              {#key data.usersTab}<AdminInviteSettings view={data.usersTab} servers={data.presetServers} />{/key}
            {:catch}{@render failedSection()}{/await}
          {:else if location.member}
            {#if member}
              {#if location.memberView === 'identity'}
                {@render editMember(member)}
              {:else if location.memberView === 'features' && data.config}
                {#key member.id}<MemberFeaturePermissions account={member} config={data.config} />{/key}
              {:else if location.memberView}
                <AccountAccessControls userId={member.id} section={location.memberView}
                  onchange={() => void refreshRouteDependencies(['settings'])} />
              {:else}
                <AuthSurface>
                  <div class="menu-row settings-display-row">
                    <AccountIdentity name={member.settings.profile?.displayName || member.username} avatar={member.settings.profile?.avatar}
                      detail={[member.username, member.email].filter(Boolean).join(' · ')} />
                  </div>
                </AuthSurface>
                <AuthSurface>
                  {#each Object.entries(memberPages) as [key, destination] (key)}
                    {#if member.role === 'user' || key !== 'access' && key !== 'invites'}
                      {@render pageLink(destination.label, memberPageHref(member.id, key as keyof typeof memberPages, membersPage), destination.icon)}
                    {/if}
                  {/each}
                </AuthSurface>
                <AccountAccessControls userId={member.id} section="summary" onchange={() => void refreshRouteDependencies(['settings'])} />
              {/if}
            {:else}
              <p class="settings-field-help">This member is no longer available.</p>
            {/if}
          {:else}
          <div class="row">
            <Button size="segment" emphasis="subtle" pressed={selectingAccounts} onclick={() => {
              selectingAccounts = !selectingAccounts;
              if (!selectingAccounts) { selectedAccounts = []; bulkAccess = false; }
            }}>{selectingAccounts ? 'Done selecting' : 'Select members'}</Button>
            {#if selectedAccounts.length}
              <Button size="segment" emphasis="subtle" onclick={() => bulkAccess = !bulkAccess}>
                Apply access to {selectedAccounts.length} selected
              </Button>
            {/if}
          </div>
          {#if bulkAccess}
            <AccountAccessControls selection={selectedAccounts} onclose={() => { bulkAccess = false; }}
              onchange={() => void refreshRouteDependencies(['settings'])} />
          {/if}
          <AuthSurface>
            {#each data.accounts.items as user (user.id)}
              {@const role = user.role === 'admin' ? 'Administrator' : 'Member'}
              {@const status = user.disabled ? 'Suspended' : user.expired ? 'Expired' : 'Active'}
              {@const name = user.settings.profile?.displayName || user.username}
              {#if selectingAccounts && user.role === 'user'}
                <Toggle class="menu-row settings-switch settings-identity-row" label={`Select ${user.username}`}
                  checked={selectedAccounts.includes(user.id)} disabled={selectedAccounts.length >= 20 && !selectedAccounts.includes(user.id)}
                  onchange={checked => {
                    selectedAccounts = checked ? [...selectedAccounts, user.id] : selectedAccounts.filter(id => id !== user.id);
                    if (!selectedAccounts.length) bulkAccess = false;
                  }}>
                  <AccountIdentity {name} avatar={user.settings.profile?.avatar} detail={role} />
                </Toggle>
              {:else}
                <a class="menu-row settings-identity-row" href={memberPageHref(user.id, undefined, membersPage)}>
                  <AccountIdentity {name} avatar={user.settings.profile?.avatar} detail={role} />
                  <span class="menu-row-note">{status}</span>
                  <span class="menu-chevron"><Icon name="right" size={16} /></span>
                </a>
              {/if}
            {/each}
          </AuthSurface>
          {#if data.accounts.next}<div class="row"><Button emphasis="subtle" href={'/settings/users?before='+data.accounts.next}>Next page</Button></div>{/if}
          {#if settingsUrl.searchParams.has('before')}<div class="row"><Button emphasis="subtle" href="/settings/users">First page</Button></div>{/if}
          <SettingsGroup label="Create a Coast account" icon="user">
            <form
              class="stack"
              onsubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  body = values(form);
                if (
                  await save(
                    'admin/users',
                    { ...body, role: newAccountRole, email: body.email || undefined },
                    'Account created.'
                  )
                ) {
                  form.reset();
                  newAccountRole = 'user';
                }
              }}
            >
              <SettingsField label="Username">
                <input name="username" required minlength="3" maxlength="32" />
              </SettingsField>
              <SettingsField label="Password">
                <input name="password" type="password" required minlength="8" autocomplete="new-password" />
              </SettingsField>
              <SettingsField label="Email (optional)"><input name="email" type="email" /></SettingsField>
              <SettingsChoice label="Role" icon="shield" options={roles} bind:value={newAccountRole}
                hint="Administrators can change installation policies and manage accounts. Members manage their own tracking and connections." />
              <Button type="submit" disabled={busy}>Create account</Button>
            </form>
          </SettingsGroup>
        {/if}
        </div>
      {:else if data.section === 'policies' && !location.policy}
        <AuthSurface>
          {#each Object.entries(policyPages) as [key, page] (key)}
            {@render pageLink(page.label, `/settings/policies?view=${key}`, page.icon)}
          {/each}
          {@render pageLink('Analytics collection', '/settings/analytics-policy', 'history')}
        </AuthSurface>
      {:else if data.section === 'policies' && policy}
        {@const config = policy}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          {#if location.policy === 'access'}
            <SettingsGroup inline label="Registration and sign-in" id="access" disabled={busy}>
              <SettingsChoice icon="shield" label="Website access" options={siteAccessOptions} bind:value={config.siteAccess}
                hint="Public profiles respect each user’s privacy settings." />
              <SettingsChoice icon="ticket" label="Registration" options={registrationOptions} bind:value={config.registrationMode} />
              <SettingsChoice icon="link" label="Required connection" options={providerOptions} bind:value={config.registrationProvider}
                hint="New accounts complete their selected imports before entering Coast. Manage providers in Integrations." />
            </SettingsGroup>
            <SettingsGroup inline label="Sessions" id="sessions" disabled={busy}>
              <SettingsField label="Session lifetime (days)" hint="After this many days without activity, members must sign in again.">
                {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="365" step="1" required bind:value={config.sessionLifetimeDays} />{/snippet}
              </SettingsField>
            </SettingsGroup>
          {:else if location.policy === 'playback'}
            <SettingsGroup inline label="Playback" id="playback-policy" disabled={busy}>
              <SettingsChoice icon="play" label="Playback delivery" options={deliveryOptions} bind:value={config.playbackDelivery} />
              <SettingsField label="Maximum bitrate (Mbps)" hint="Limit each stream’s bitrate. Playback links also have a shared bandwidth limit.">
                {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="1000" required bind:value={config.maxBitrateMbps} />{/snippet}
              </SettingsField>
              <SettingsSwitch label="Allow Jellyfin transcoding" icon="jellyfin" descriptionBelow bind:checked={config.allowTranscoding} />
            </SettingsGroup>
            <SettingsGroup inline label="VRChat sharing" disabled={busy}>
              <SettingsSwitch label="Allow H.265 for VRChat links" icon="share" descriptionBelow bind:checked={config.allowVrchatHevc}
                description="Offer an experimental H.265 stream. Support depends on the VRChat world player and the viewer’s device." />
              <SettingsField label="VRChat idle timeout (minutes)" hint="How long an idle VRChat viewer keeps its stream and bandwidth reservation. Link expiration and auto-revoke can end it sooner.">
                {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="120" step="1" required bind:value={config.vrchatViewerIdleMinutes} />{/snippet}
              </SettingsField>
            </SettingsGroup>
            <SettingsGroup inline label="Subtitles" disabled={busy}>
              <SettingsChoice icon="subtitles" label="Default subtitle mode" options={subtitleOptions} bind:value={config.subtitleDefault} />
              <SettingsField label="Default subtitle languages" hint="List language codes in order of preference, separated by commas.">
                {#snippet children(help)}<input aria-describedby={help} bind:value={policyLanguagesText} placeholder="en, fr" />{/snippet}
              </SettingsField>
            </SettingsGroup>
          {:else if location.policy === 'library'}
            <SettingsGroup inline label="Metadata sources" id="metadata" disabled={busy}
              description="TMDB supplies film and TV catalogue titles and episode order. These settings control the sources for other fields. Personal choices and admin overrides still apply.">
              {#each metadataFamilies as family (family)}
                {@const preference = sourcePreference(config.metadataSource, family)}
                <SettingsChoice label={familyLabels[family]} options={metadataOptions}
                  value={Array.isArray(preference) ? preference.join(',') : preference}
                  onchange={value => chooseSourceOrder(family, value)} />
              {/each}
            </SettingsGroup>
            <SettingsGroup inline label="Artwork cache" disabled={busy}>
              <SettingsSwitch label="Cache TMDB artwork" icon="image" descriptionBelow bind:checked={config.cacheTmdbArtwork}
                description="Save a shared copy of TMDB artwork when someone views it." />
              <SettingsSwitch label="Cache media server artwork" icon="server" descriptionBelow bind:checked={config.cacheServerArtwork}
                description="Reuse saved artwork for members who have access to the same media." />
            </SettingsGroup>
          {:else if location.policy === 'network'}
            <SettingsGroup inline label="Provider access" id="network" disabled={busy}>
              <SettingsSwitch label="Allow Trakt synchronisation" icon="trakt" descriptionBelow bind:checked={config.enableTrakt} />
              <SettingsField label="Allowed provider ports" stacked hint="Comma-separated ports (1–65535). Coast checks these when connecting to services. Active playback continues.">
                {#snippet children(help)}<input aria-describedby={help} bind:value={portsText} />{/snippet}
              </SettingsField>
              <SettingsField label="Allowed server hostnames" stacked hint="Enter one hostname per line. Leave blank to use configured servers.">
                {#snippet children(help)}<textarea aria-describedby={help} rows="3" bind:value={allowlistText}></textarea>{/snippet}
              </SettingsField>
            </SettingsGroup>
          {:else if location.policy === 'installation'}
            <SettingsGroup inline label="Notifications" id="notifications" disabled={busy}>
              <SettingsChoice icon="clock" label="Default notification duration" options={notificationOptions}
                value={config.notificationLevel === 'silent' ? 'normal' : config.notificationLevel}
                onchange={value => config.notificationLevel = value} />
              <SettingsSwitch label="Let members set notification duration" icon="bell" descriptionBelow bind:checked={config.allowNotificationSilencing}
                description="Members can change this in Settings → Notifications." />
            </SettingsGroup>
          {/if}
        </form>
      {:else if data.section === 'developer' && policy}
        <form id={draftForm} class="settings-sections form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
            <SettingsGroup inline label="Development" id="development" disabled={busy}>
              <SettingsSwitch label="Developer mode" icon="sliders" descriptionBelow bind:checked={policy.developerMode}
                description="Pause automatic jobs, queued work and cleanup. Running jobs finish, and you can still run jobs manually." />
            </SettingsGroup>
          <AuthSurface>{@render pageLink('UI reference', '/settings/ui-reference', 'sliders')}</AuthSurface>
        </form>
      {:else if data.section === 'activity'}
        <div class="settings-sections form-width">
          {#if policy}
            {@const config = policy}
            <form id={draftForm} class="stack" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
              <SettingsGroup inline label="Diagnostic logging" disabled={busy}>
                <SettingsChoice icon="list" label="Log level" options={diagnosticsOptions} bind:value={config.diagnosticLevel}
                  hint="Error records failures. Warn adds recoverable problems, Info adds routine outcomes and slow requests, Debug adds lifecycle events and cancelled requests, and Trace adds playback and provider details." />
                <SettingsField label="Maximum log size (MiB)" hint="The default is 256 MiB. Coast removes the oldest application diagnostics when either retention limit is reached.">
                  {#snippet children(help)}<input aria-describedby={help} type="number" min="4" max="4096" step="1" required bind:value={config.diagnosticMaxSizeMiB} />{/snippet}
                </SettingsField>
                <SettingsField label="Maximum log age (days)" hint="The default is seven days. Lowering either limit removes older logs on the next read or write. Coast keeps security, resource and audit records separately.">
                  {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="365" step="1" required bind:value={config.diagnosticMaxAgeDays} />{/snippet}
                </SettingsField>
              </SettingsGroup>
            </form>
          {/if}
          <SettingsGroup label="Recent diagnostics" icon="download">
            <AuthSurface>
              <a class="menu-row" href="/api/v1/diagnostics?download">
                <Icon name="download" size={16} /><span>Download recent diagnostics</span>
                <span class="menu-chevron"><Icon name="right" size={16} /></span>
              </a>
            </AuthSurface>
            <p class="settings-field-help">Application and playback diagnostics exclude sensitive credentials and personal data.</p>
          {#if data.diagnostics.length}<div class="stack">
              {#each data.diagnostics as event}<details class="diagnostic-record glass" use:liquidGlass={{ renderer: 'css' }}>
                  <summary>
                    <span class="row-text-stack">
                      <span>{event.level} · {event.kind} · {event.message}</span>
                      <small>{new Date(event.createdAt).toLocaleString()}</small>
                    </span>
                  </summary>
                  <pre>{JSON.stringify(
                      {
                        level: event.level,
                        correlationId: event.correlationId,
                        requestId: event.requestId,
                        ...event.detail,
                      },
                      null,
                      2
                    )}</pre>
                </details>{/each}
            </div>{:else}<EmptyState
              title="No diagnostics to review."
              description="Application and playback errors will appear here when they need your attention."
              icon="shield"
            />{/if}
          </SettingsGroup>
          {#if data.loggingAudit.length || data.metadataAudit.length}
            <SettingsGroup label="Audit activity" icon="history">
              {#each data.loggingAudit as event}
                <p class="settings-field-help">Diagnostic logging changed from {event.previous} to {event.next} · {new Date(event.createdAt).toLocaleString()}</p>
              {/each}
              {#each data.metadataAudit as event}
                <p class="settings-field-help">{event.message} · {new Date(event.createdAt).toLocaleString()}</p>
              {/each}
            </SettingsGroup>
          {/if}
        </div>
      {/if}
  </section>
{/snippet}
{#snippet resetConfirmation()}
  <div class="stack">
    <p>
      This resets appearance, notification, playback and conflict resolution preferences. Subtitle
      defaults follow your administrator’s current policy.
    </p>
    <p class="settings-field-help">
      Your profile, tracking data, passwords and linked service accounts are preserved.
    </p>
    <div class="row">
      <Button
        disabled={busy}
        onclick={resetPreferences}
      >{busy ? 'Restoring…' : 'Restore all preferences'}</Button>

      <Button disabled={busy} onclick={() => resetOpen = false}>Keep preferences</Button>
    </div>
  </div>
{/snippet}
{#snippet dialogs()}
  <div class="settings-dialog">



<Dialog
  onclose={() => deleteId = ''}
  open={!!deleteId}
  title="Delete this Coast account?"
>
  <div class="stack">
    <p>
      This removes the Coast account and its local tracking data. Linked service accounts will
      remain intact.
    </p>
    <p class="settings-field-help">External account deletion is not supported by the current adapters.</p>
    <div class="row">
      <Button
        danger
        disabled={busy}
        onclick={async () => {
          if (await save(`admin/users/${deleteId}`, {}, 'Account deleted.', 'DELETE')) {
            deleteId = '';
            void onsection('/settings/users', { replace: true });
          }
        }}
      >Delete Coast account</Button>
      <Button disabled={busy} onclick={() => deleteId = ''}>Cancel</Button>
    </div>
  </div></Dialog
>



  </div>
{/snippet}


<style>
  .dashboard-status {
    min-block-size: clamp(130px, 25dvh, 260px);
    margin: var(--gutter);
    background: var(--surface);
    border-radius: var(--glass-surface-radius);
  }
  .page-link-label { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
  .page-link-label + :global(.menu-row-note) { max-inline-size: 42%; overflow-wrap: anywhere; text-align: end; }

  .api-permissions { min-width: 0; border: 0; padding: 0; margin: 0; }
  .api-permissions > legend { margin-block-end: var(--auth-action-gap); }
  .save-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--auth-action-gap);
  }
  .account-note { margin-inline-start: auto; overflow-wrap: anywhere; text-align: end; }
  .health-status { text-transform: capitalize; }
  .diagnostic-record {
    padding: var(--editor-menu-frame);
    border-radius: var(--glass-surface-radius);
    min-inline-size: 0;
  }
  .diagnostic-record summary {
    border-radius: calc(var(--glass-surface-radius) - var(--editor-menu-frame));
    overflow-wrap: anywhere;
  }
  .diagnostic-record pre {
    font-size: var(--text-sm);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: var(--inset-control-fill);
    padding: var(--settings-row-inset);
    border-radius: calc(var(--glass-surface-radius) - var(--editor-menu-frame));
    margin: 0 var(--settings-row-inset) var(--settings-row-inset);
  }
</style>
