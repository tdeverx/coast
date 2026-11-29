<script lang="ts">
  import { reportFailure, useClient } from '#lib/ui/client-context.js';
  import AccountAccessControls from './AccountAccessControls.svelte';
  import { metadataFamilies, metadataProviders, sourcePreference, type MetadataFamily, type MetadataProviderName } from '#lib/catalogue/metadata/resolve.js';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import { profilePath } from '#lib/profile/url.js';
  import { diagnosticLevels } from '#lib/diagnostics.js';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import SettingsOverview from '#lib/settings/SettingsOverview.svelte';
  import MemberFeaturePermissions from '#lib/settings/MemberFeaturePermissions.svelte';
  import SettingsSidebar from '#lib/settings/SettingsSidebar.svelte';
  import UnmatchedCatalogueItems from '#lib/settings/UnmatchedCatalogueItems.svelte';
  import { detailPanelHref } from '#lib/media/detail-target.js';
  import type { LayoutData } from '../../../routes/$types';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import { experimentalFeatures, featureDefinitions, type Feature, type FeatureChoices } from '#lib/features.js';
  import {apiScopes,apiScopeLabels,type ApiScope} from '#lib/public-api.js';
  import { collectionCategories, collectionRules } from '#lib/collection/preferences.js';
  import { categoryEnabled } from '#lib/experimental.js';
  import { traktPreferences } from '#lib/providers/trakt/access.js';
  import {audiences,socialSections,socialCategories} from '#lib/social/model.js';
  import {
    settingsTitles as titles,
    settingsDescriptions as descriptions,
    preferenceFields,
    policyFields,
    selectSettings,
  } from '#lib/settings/sections.js';
  import ConflictList from '#lib/ui/components/ConflictList.svelte';
  import { page } from '$app/state';
  import { onDestroy, tick, untrack } from 'svelte';
  import { beforeNavigate, goto } from '$app/navigation';
  import { navigateMedia } from '#lib/ui/media-navigation.js';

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
  const loadInvites = () => import('./AdminInviteSettings.svelte');
  const { change, preview, feedback } = useClient();
  let { data, target, open = true, onclose, onclosed, onsection = navigateMedia }: {
    data: Pick<LayoutData, 'user' | 'capabilities' | 'experimentalMusic' | 'experimentalGaming' | 'experimentalBooks' | 'experimentalComics'>
      & Awaited<ReturnType<typeof import('../data.server.js').loadSettingsData>>;
    target?: string; open?: boolean; onclose?: () => void; onclosed?: () => void; onsection?: (href: string) => void;
  } = $props();
  let mounted = true;
  onDestroy(() => { mounted = false; });
  const settingsUrl = $derived(target ? new URL(target, page.url.href) : page.url);
  const activeSection = $derived(settingsUrl.pathname === '/settings' ? undefined : data.section);
  const viewer = $derived(target ? data.user : page.data.user);
  const identity = $derived({
    name: viewer?.settings.profile?.displayName || viewer?.username || 'Account',
    avatar: viewer?.settings.profile?.avatar,
  });
  let undoReset = $state<Record<string, unknown>>();
  const draftForm = 'coast-settings-draft';
  const accountSegments = [
    { id: 'users', label: 'Members', icon: 'friends', href: '/settings/users' },
    { id: 'invites', label: 'Invitations', icon: 'ticket', href: '/settings/users?view=invites' },
    { id: 'defaults', label: 'Invitation defaults', icon: 'sliders', href: '/settings/users?view=defaults' },
  ] as const;
  const panelKey = $derived(activeSection === 'users' ? data.usersTab : undefined);
  const connectionProviders = $derived(data.providers.filter(provider =>
    provider.enabled && !['tmdb', 'igdb'].includes(provider.provider)));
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
  const availableFeatures = $derived(featureDefinitions.filter(([key]) => data.featurePermissions[key]));
  const featureGroups = $derived(([
    { label: 'Optional features', icon: 'sparkle', rows: availableFeatures.filter(([key]) => !experimentalFeatures.includes(key)) },
    { label: 'Experiments', icon: 'sliders', rows: availableFeatures.filter(([key]) => experimentalFeatures.includes(key)) },
  ] as const).filter(group => group.rows.length));
  const featureIcons: Record<Feature, IconName> = {
    screen: 'film', music: 'volume', game: 'gamepad', book: 'library', comic: 'layers',
    personalisation: 'sparkle', cardLayouts: 'image', social: 'friends', presence: 'broadcast',
    playback: 'play', reader: 'library', parties: 'party', planning: 'calendar', sharing: 'share',
    requests: 'request', richToasts: 'bell', cardTasteScores: 'sparkle', homeProfiles: 'friends', api: 'key',
  };

  const requestedPolicy = $derived(activeSection === 'policies' ? settingsUrl.hash.slice(1) : '');
  $effect(() => {
    const group = requestedPolicy;
    if (group) void tick().then(() => document.getElementById(group)?.scrollIntoView({ block: 'start' }));
  });
  const canEditName = $derived(activeSection === 'account' && !!viewer && !viewer.access?.libraryOnly);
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
  const roles = choices([['user', 'User'], ['admin', 'Administrator']], 'user');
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


  let accountDetail=$state(''),bulkAccess=$state(false),selectingAccounts=$state(false),selectedAccounts=$state<string[]>([]);
  const membersPage = $derived(settingsUrl.searchParams.get('before'));
  $effect(() => {
    // Route changes drop the previous list's selection, while a data refresh preserves it.
    data.usersTab;
    membersPage;
    selectedAccounts = [];
    bulkAccess = false;
    accountDetail = '';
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
  let initializedSection = untrack(() => activeSection);
  const fields = $derived(
    data.section === 'policies'
      ? policyFields
      : data.section === 'activity'
        ? ['diagnosticLevel', 'diagnosticMaxSizeMiB', 'diagnosticMaxAgeDays']
        : data.section === 'appearance'
          ? preferenceFields.appearance.filter(key => key !== 'shareDemand' || viewer?.access?.libraryOnly)
          : data.section === 'privacy'
            ? [...preferenceFields.privacy, 'shareDemand']
            : preferenceFields[data.section as keyof typeof preferenceFields] ?? []);

  let saved = $state(untrack(() => JSON.stringify(selectSettings(['policies', 'activity', 'users'].includes(data.section) ? policy ?? {} : prefs, fields))));

  const draft = $derived({
    ...selectSettings(['policies', 'activity', 'users'].includes(data.section) ? policy ?? {} : prefs, fields),
    ...data.section === 'playback'
      ? { subtitleLanguages: splitValues(subtitleLanguagesText, ',') }
      : {},
    ...data.section === 'policies'
      ? {
        subtitleLanguages: splitValues(policyLanguagesText, ','),
        allowedProviderPorts: splitValues(portsText, ',').map(Number),
          serverAllowlist: splitValues(allowlistText, '\n'),
      }
      : {}
  });
  const dirty = $derived(canEditName ? displayName.trim() !== (viewer?.settings.profile?.displayName ?? '')
    : fields.length > 0 && JSON.stringify(draft) !== saved);
  function readPreferences() {
    const defaults = data.defaults;
    const settings = viewer?.settings;
    const preferences = structuredClone({
      ...defaults, ...settings,
      subtitleLanguages: settings?.subtitleLanguages ?? defaults.subtitleLanguages,
    });
    if (preferences.notificationLevel === 'silent') preferences.notificationLevel = null;
    if (data.section === 'privacy') {
      const notifications = { ...preferences.social.notifications };
      for (const [kind] of socialNotificationOptions) notifications[kind] ??= true;
      preferences.social.notifications = notifications;
    }
    return preferences;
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
    saved = JSON.stringify(selectSettings(['policies', 'activity', 'users'].includes(data.section) ? policy ?? {} : prefs, fields));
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

  beforeNavigate(({ cancel, to, shallow, willUnload }) => {
    if (preview || !open || !busy && !dirty) return;
    if (willUnload) { cancel(); return; }
    if (target && shallow) {
      const next = to && detailPanelHref(to.url, {});
      if (!next || new URL(next, page.url.href).pathname === settingsUrl.pathname) return;
    } else if (to?.url.pathname === settingsUrl.pathname) return;
    if (!canLeave()) cancel();
  });
  const conflictOptions = $derived.by(() => {
    const options = choices<string>([['manual', 'Manual · review every conflict'], ['coast', 'Coast wins automatically']], 'refresh');
    for (const provider of data.providers) {
      if (!provider.enabled || ['tmdb', 'igdb'].includes(provider.provider) || provider.connection?.status !== 'connected') continue;
      const account = provider.connection.username ? ` · ${provider.connection.username}` : '';
      options.push({ id: provider.connection.id, label: `${provider.name}${account} wins automatically`, icon: 'link' });
    }
    if (!options.some(option => option.id === prefs.syncConflictWinner)) {
      options.push({ id: prefs.syncConflictWinner, label: 'Preferred account unavailable · manual review', icon: 'info' });
    }
    return options;
  });
  $effect(() => {
    // Background refreshes must not erase unsaved edits on the current page.
    if (activeSection === initializedSection) return;
    initializedSection = activeSection;
    resetOpen = false;
    untrack(restoreDraft);
  });
  async function saveDraft() {
    const submitted: Record<string, unknown> = $state.snapshot(draft);
    if (data.section === 'features') {
      const previous = JSON.parse(saved).features as FeatureChoices | undefined;
      submitted.features = Object.fromEntries(Object.entries(prefs.features ?? {}).filter(([key, value]) =>
        data.featurePermissions[key] && value !== previous?.[key as Feature]));
    }
    if (
      await save(
        ['policies', 'activity', 'users'].includes(data.section) ? 'settings/system' : 'settings',
        submitted,
        data.section === 'activity'
          ? 'Diagnostic logging updated. Changes are active now.'
          : data.section === 'policies'
            ? 'System policies saved. Changes are active now.'
            : data.section === 'users'
              ? 'Jellyfin sign-in policies saved.'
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
  {#if dirty}
    <div class="save-controls">
      <div class="row">
        <Button size="segment" emphasis="subtle" disabled={busy} onclick={restoreDraft}>Discard changes</Button>
      </div>
      {#if !busy}<p class="small" role="status">Unsaved changes</p>{/if}
    </div>
  {/if}
{/snippet}

{#snippet editMember()}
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
      <h3>Edit {account.username}</h3>
      <SettingsField label="Email (optional)" stacked>
        <input type="email" bind:value={account.email} maxlength="254" disabled={busy} />
      </SettingsField>
      <SettingsChoice label="Role" options={roles} bind:value={account.role} disabled={busy || account.id === viewer?.id} />
      <SettingsSwitch label="Disable Coast account" descriptionBelow bind:checked={account.disabled} disabled={busy || account.id === viewer?.id} />
      <SettingsField label="Personal stream limit (Mbps)">
        <input type="number" min="1" max="1000" bind:value={account.personalBitrateMbps} disabled={busy} />
      </SettingsField>
      <SettingsField label="Shared playback budget (Mbps)" hint="Managed profiles get equal shares of this budget. Link viewers share one slot when playback sharing is enabled.">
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
  {/if}
{/snippet}

<svelte:head>{#if open && !preview}<title>{activeSection ? titles[activeSection] : 'Settings'} · Coast</title>{/if}</svelte:head>
<SettingsSidebar {open} onclose={closeSettings} {onclosed}>
    <SettingsOverview section={activeSection} requestedArea={settingsUrl.searchParams.get('area')} requestedGroup={settingsUrl.searchParams.get('group')} {panelKey} onclose={closeSettings}
      appearanceNote={viewer?.settings.liquidGlass === false ? 'Standard' : 'Liquid glass'}
      privacyNote={audiencesOptions.find(option => option.id === (viewer?.settings.social?.audience ?? 'friends'))?.label ?? 'Friends'}
      {identity} admin={viewer?.role === 'admin'} libraryOnly={viewer?.access?.libraryOnly === true}
      homeProfiles={data.capabilities?.homeProfiles === true}
      saveForm={activeSection && (fields.length || canEditName) ? draftForm : undefined} {busy} {dirty}
      {subnavigation} {dialogs}>
      {@render settingsContent()}
    </SettingsOverview>
  </SettingsSidebar>
{#snippet subnavigation()}
    {#if activeSection === 'users'}
      <SettingsChoice label="Accounts" options={accountSegments} value={data.usersTab}
        onchange={value => { const destination = accountSegments.find(option => option.id === value); if (destination) onsection(destination.href); }} />
    {/if}
  {/snippet}
{#snippet loadingSection()}
  <p class="small muted" role="status">Loading settings…</p>
{/snippet}
{#snippet failedSection()}
  <p class="small" role="alert">Could not load this section. Reload Coast to try again.</p>
{/snippet}
{#snippet demandSharing()}
  <SettingsGroup label="Share with administrators" icon="shield" disabled={busy}>
    <SettingsSwitch label="Share missing demand" icon="share" descriptionBelow bind:checked={prefs.shareDemand}
      description="Administrators can see your needed titles and request status. This does not change profile visibility." />
  </SettingsGroup>
{/snippet}
{#snippet settingsContent()}
  <section class="settings-main" aria-label={titles[data.section]}>
    <p class="section-description settings-field-help">{descriptions[data.section]}</p>

      {#if data.section === 'features'}
        <form id={draftForm} class="stack form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          {#if featureGroups.length}
            {#each featureGroups as group (group.label)}
              <SettingsGroup label={group.label} icon={group.icon} disabled={busy}>
                {#each group.rows as [key, title, description] (key)}
                  <SettingsSwitch label={title} icon={featureIcons[key]} {description} descriptionBelow checked={prefs.features?.[key] !== false}
                    onchange={checked => { prefs.features = { ...prefs.features, [key]: checked }; }} />
                {/each}
              </SettingsGroup>
            {/each}
            {@render saveControls()}
          {:else}
            <p class="small">There are no optional features available for your account.</p>
          {/if}
        </form>
      {:else if data.section === 'features-policy' && data.installationFeatureDefaults}
        <div class="stack">
          {#each data.accounts.items as member (member.id)}
            <MemberFeaturePermissions account={member} config={data.installationFeatureDefaults} />
          {/each}
          {#if data.accounts.next}<Button href={`/settings/features-policy?before=${data.accounts.next}`}>Next page</Button>{/if}
          {#if settingsUrl.searchParams.has('before')}<Button href="/settings/features-policy">First page</Button>{/if}
        </div>
      {:else if data.section === 'collection'}
        <form id={draftForm}
          class="stack form-width"
          onsubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          <p class="small">Explicitly collected items always stay in Collection. These rules only control automatic membership.</p>
          {#each collectionCategories.filter((category) => categoryEnabled({ ...data, features: page.data.capabilities }, category.value)) as category}
            <SettingsGroup label={category.label} icon={sharingMedia[category.value].icon} disabled={busy}>
              {#each collectionRules.filter((rule) => !['book', 'comic'].includes(category.value) || rule.value !== 'queue') as rule}
                <SettingsSwitch label={rule.label} descriptionBelow
                  bind:checked={prefs.collection[category.value][rule.value]} />
              {/each}
            </SettingsGroup>
          {/each}
          {@render saveControls()}
        </form>
      {:else if data.section === 'privacy'}
        <form id={draftForm}
          class="stack form-width"
          onsubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          <SettingsGroup label="Profile visibility" icon="user" disabled={busy}>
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
          <SettingsGroup label="Social notifications" icon="bell" disabled={busy} description="Incoming friend requests appear in Friends.">
            {#each socialNotificationOptions as [kind, label, icon] (kind)}
              <SettingsSwitch {label} {icon} descriptionBelow
                checked={prefs.social.notifications?.[kind] !== false}
                onchange={checked => {
                  prefs.social = {
                    ...prefs.social,
                    notifications: { ...prefs.social.notifications, [kind]: checked },
                  };
                }} />
            {/each}

          </SettingsGroup>
          {@render demandSharing()}
          {@render saveControls()}
        </form>
      {:else if data.section === 'appearance'}<form id={draftForm}
          class="stack form-width"
          onsubmit={(e) => {
            e.preventDefault();
            void saveDraft();
          }}
        >
          <SettingsGroup label="Display" icon="sliders" disabled={busy}>
            <SettingsSwitch label="Liquid glass" icon="layers" descriptionBelow bind:checked={prefs.liquidGlass}
              description="Use glass effects where supported. Turn off to use the blur fallback." />
            <SettingsSwitch label="Full-width content" icon="fullscreen" descriptionBelow bind:checked={prefs.fullWidth}
              description="Let your library make the most of the screen. Heroes always stay edge-to-edge." />
            <SettingsSwitch label="Prefer original titles" icon="uppercase" descriptionBelow bind:checked={prefs.originalTitles}
              description="Use a title’s original language where it is available." />
            <SettingsSwitch label="Black and white missing artwork" icon="image" descriptionBelow bind:checked={prefs.monochromeMissing}
              description="Show unavailable media in black and white." />
          </SettingsGroup>
          <SettingsGroup label="Comic reader" icon="library" disabled={busy}>
            <SettingsSwitch label="Sanitize odd page counts" icon="library" descriptionBelow bind:checked={prefs.sanitizeOddReadingPages}
              description="Remove an unmatched final comic face after splitting spreads. Turn off to keep every face and add unprinted binding pages. Applies the next time you open the reader." />
          </SettingsGroup>
          <SettingsGroup label="Regional metadata" icon="discover" disabled={busy}>
            <SettingsChoice icon="discover" label="Region" options={regions.some(option => option.id === prefs.region)
              ? regions : [...regions, { id: prefs.region, label: prefs.region, icon: 'discover' }]} bind:value={prefs.region}
              hint="Used for age certificates and regional metadata." />
          </SettingsGroup>
          <SettingsGroup label="Notifications" icon="bell" disabled={busy}>
            <SettingsChoice icon="clock" disabled={busy || !data.allowNotificationSilencing} label="Toast duration"
              options={personalNotifications} value={prefs.notificationLevel ?? 'default'}
              hint="Important notices stay visible until dismissed."
              onchange={value => prefs.notificationLevel = value === 'default' ? null : value} />
          </SettingsGroup>
          {#if viewer?.access?.libraryOnly}{@render demandSharing()}{/if}
          {@render saveControls()}
        </form>
      {:else if data.section === 'playback'}<form id={draftForm}
          class="stack form-width"
          onsubmit={(e) => {
            e.preventDefault();
            void saveDraft();
          }}
        >
          <SettingsGroup label="Audio" icon="volume" disabled={busy}>
            <SettingsSwitch label="Prefer original audio" icon="volume" descriptionBelow bind:checked={prefs.preferOriginalAudio}
              description="Use the original-language track when available. Otherwise, use the source’s default audio." />
          </SettingsGroup>
          <SettingsGroup label="Subtitles" icon="subtitles" disabled={busy}>
            <SettingsSwitch label="Always enable subtitles" descriptionBelow bind:checked={prefs.subtitlesAlways}
              description="Use your preferred track or the first available track. Turn this off to use the installation default." />
            <SettingsField label="Preferred subtitle languages" hint="Language codes in preference order, separated by commas.">
              {#snippet children(help)}<input aria-describedby={help} bind:value={subtitleLanguagesText} placeholder="en, fr" />{/snippet}
            </SettingsField>
            <SettingsSwitch label="Ask before playback" descriptionBelow bind:checked={prefs.subtitlePrompt}
              description="Choose subtitle preferences before starting a title." />
          </SettingsGroup>
          {#if data.experimentalMusic}
            <SettingsGroup label="Music listening" icon="volume" disabled={busy}>
              <SettingsField label="Listen threshold (%)" hint="Count a listen after this percentage plays. Coast uses the setting when playback starts.">
                {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="100" step="1" bind:value={prefs.listenThreshold} />{/snippet}
              </SettingsField>
            </SettingsGroup>
          {/if}
          <p class="small">
            Quality and delivery follow the administrator’s server policy. You can choose an
            available edition on a title’s details page.
          </p>
          {@render saveControls()}
        </form>

        {#if data.playbackLinks.length}
          <SettingsGroup label="Playback invitations" icon="share">
            {#each data.playbackLinks as link}
              <div class="panel spread">
                <div>
                  <a href={`/share?id=${link.id}`}>Open invitation</a>

                  <p class="small muted">
                    {link.revokedAt
                      ? 'Revoked'
                      : new Date(link.expiresAt) <= new Date() ? 'Expired' : link.claimedAt ? 'Opened' : 'Available'} · {link.together ? 'Together' : 'Single item'} · {new Date(link.expiresAt).toLocaleString()}
                  </p>
                </div>

                <Button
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
      {:else if data.section === 'api'}
        <div class="stack form-width">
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
              <SettingsField label="Expires in days">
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
            <div class="panel stack">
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

              <Button emphasis="subtle" onclick={() => apiToken = ''}>Hide</Button>
            </div>
          {/if}

          <SettingsGroup label="Manage tokens" icon="key">
            {#each data.apiTokens as token (token.id)}
              <div class="panel stack">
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
                        await change(`settings/tokens/${token.id}`, undefined, 'DELETE');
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
        <div class="stack form-width">
          <SettingsGroup label="Profile & sign-in" icon="user">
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
              {#if data.initialImports}
                <a class="menu-row" href="/onboarding?step=imports">
                  <Icon name="history" size={16} /><span>Initial imports</span><span class="menu-chevron"><Icon name="right" size={16} /></span>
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
                {#if dirty}{@render saveControls()}{/if}
              </form>
            {/if}
          </SettingsGroup>
          <SettingsGroup label="Coast password" icon="key">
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
          <SettingsGroup label="Restore preferences" icon="retry">
            <div>
              <Button

                disabled={busy}
                onclick={() => {
                  error = '';
                  resetOpen = true;
                }}>Restore defaults…</Button
              >
              {#if undoReset}<Button disabled={busy} onclick={async () => {
                if (await save('settings/undo-reset', undoReset, 'Preference restore undone.')) {
                  undoReset = undefined;
                  restoreDraft();
                }
              }}>Undo restore</Button>{/if}
            </div>
            <p class="settings-field-help">Reset appearance, notifications, playback and conflict resolution to the installation defaults. Your profile, tracking data and linked accounts stay in place.</p>
            {#if resetOpen}{@render resetConfirmation()}{/if}
          </SettingsGroup>
          <SettingsGroup label="About Coast" icon="info">
            <p class="small">
              Coast 0.1.0 · AGPL-3.0-only<br />Your installation owns your tracking data. No
              telemetry is sent to Coast developers.
            </p>
            <p class="small">
              Metadata supplied by TMDB when configured. This product is not endorsed or certified
              by TMDB.
            </p>
          </SettingsGroup>
        </div>
      {:else if data.section === 'connections'}<div class="stack form-width">
          {#if connectionProviders.length}
            {#await loadConnections()}{@render loadingSection()}
            {:then { default: ConnectionCard }}
              {#each connectionProviders as provider (provider.id)}
                <ConnectionCard {provider} {dynamicCollectionExports} sources={linkedJellyfinSources} />
              {/each}
            {:catch}{@render failedSection()}{/await}
          {:else}
            <EmptyState
              title="Connect your world."
              description="An administrator can add Jellyfin, Trakt, and Seerr integrations. Then you can link your own accounts here."
              icon="server"
              >{#if page.data.user?.role === 'admin'}<Button href="/settings/integrations"
                  >Add an integration</Button
                >{/if}</EmptyState
            >{/if}
          <AuthSurface>
            <a class="menu-row" href="/settings/pending">
              <Icon name="refresh" size={16} /><span>Sync conflicts</span><span class="menu-chevron"><Icon name="right" size={16} /></span>
            </a>
          </AuthSurface>
          <p class="small">Your tracking stays in Coast when you disconnect.</p>
          <form id={draftForm}
            class="stack"
            onsubmit={(event) => {
              event.preventDefault();
              void saveDraft();
            }}
          >
            <SettingsGroup label="Conflict resolution" icon="retry" disabled={busy}>
              <SettingsChoice icon="retry" label="Preferred winner" options={conflictOptions} bind:value={prefs.syncConflictWinner}
                hint="The preferred account resolves conflicts it can verify. Review other changes in Sync conflicts." />
            </SettingsGroup>
            <SettingsGroup label="Watch history" icon="history" disabled={busy}>
              <SettingsSwitch label="Clear plays when marked unwatched" descriptionBelow bind:checked={prefs.clearPlaysOnUnwatch} disabled={busy}
                description="Clear all plays for that title in Coast and send removals to linked accounts that allow them." />
            </SettingsGroup>
            {@render saveControls()}
          </form>
        </div>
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
            <a href="/settings/connections" class="menu-row">
              <Icon name="sliders" size={16} /><span>Change preferred winner</span>
              <span class="menu-chevron"><Icon name="right" size={16} /></span>
            </a>
          </AuthSurface>
          <ConflictList conflicts={data.conflicts} />
        </div>
      {:else if data.section === 'admin'}<div class="stack">
          <SettingsGroup label="Installation health" icon="server">
            <div class="health-grid">
              <div class="panel">
                <Icon name="server" />
                <h3>Database</h3>
                <strong class="text-accent">{data.health?.database.status}</strong>
                <p class="small">{data.health?.database.latencyMs} ms response</p>
              </div>
              <div class="panel">
                <Icon name="clock" />
                <h3>External actions</h3>
                <strong>{data.actions.filter((a) => a.state === 'pending').length} pending</strong>
                <p class="small">
                  {data.actions.filter((a) => a.state === 'failed').length} need attention
                </p>
              </div>
              <div class="panel">
                <Icon name="shield" />
                <h3>Private by default</h3>
                <strong>No telemetry</strong>
                <p class="small">Your installation, your data</p>
              </div>
            </div>
          </SettingsGroup>
          <SettingsGroup label="Integration health" icon="link">
            <AuthSurface>
              <a class="menu-row" href="/settings/integrations"><Icon name="server" size={16} />Manage integrations<span class="menu-chevron"><Icon name="right" size={16} /></span></a>
            </AuthSurface>
            {#if data.providers.length}<div class="panel">
                {#each data.providers as p}<div class="spread integration-row">
                    <span>{p.name}</span><span class="badge"
                      >{p.configured ? 'Configured' : 'Needs setup'}</span
                    >
                  </div>{/each}
              </div>{:else}<p class="small">
                No services are connected yet. You can still track titles in Coast.
              </p>{/if}
          </SettingsGroup>
          <SettingsGroup label="Missing media demand" icon="library">
            {#await loadDemand()}{@render loadingSection()}
            {:then { default: AdminDemand }}<AdminDemand query={data.demandQuery} />
            {:catch}{@render failedSection()}{/await}

          </SettingsGroup>
          <SettingsGroup label="Requests needing attention" icon="request">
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
                            <Button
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
              </div>{:else}<p class="small">No requests need attention.</p>{/if}
          </SettingsGroup>
          <SettingsGroup label="Failed actions" icon="retry">
            <QueueList
              actions={data.actions.filter((a) => a.state === 'failed')}
              emptyTitle="No failed jobs"
              emptyDescription="Jobs that need attention will appear here."
            />
          </SettingsGroup>
          <SettingsGroup label="Send an important notice" icon="bell">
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
              <SettingsChoice label="Presentation" options={notificationOptions} bind:value={noticePresentation} />
              <SettingsSwitch name="locked" label="Mark as important" descriptionBelow
                description="Keep this notice visible until each recipient dismisses it." />
              <Button type="submit" disabled={busy}>Send notice</Button>
            </form>
          </SettingsGroup>
        </div>
      {:else if data.section === 'integrations'}
        {#if data.unmatchedCatalogue}
          <UnmatchedCatalogueItems data={data.unmatchedCatalogue} />
        {:else}
          <div class="stack">
            <div class="row">
              <Button href="/settings/integrations?view=unmatched" emphasis="subtle">Unmatched Jellyfin items</Button>
              <Button href="/settings/integrations?view=unmatched-trakt" emphasis="subtle">Unmatched Trakt items</Button>
            </div>
            {#await loadIntegrations()}{@render loadingSection()}
            {:then { default: IntegrationSettings }}
              <IntegrationSettings editId={settingsUrl.searchParams.get('integration') ?? undefined}
                providers={data.providers} experimentalGaming={data.integrationMedia.gaming} experimentalComics={data.integrationMedia.comics} />
            {:catch}{@render failedSection()}{/await}
          </div>
        {/if}
      {:else if data.section === 'users'}<div class="stack">
          {#if data.usersTab!=='users'}
            {#await loadInvites()}{@render loadingSection()}
            {:then { default: AdminInviteSettings }}
              {#key data.usersTab}<AdminInviteSettings view={data.usersTab} connections={data.inviteAuthorities} />{/key}
            {:catch}{@render failedSection()}{/await}
          {:else}
          <div class="row">
            <Button size="segment" emphasis="subtle" pressed={selectingAccounts} onclick={() => {
              selectingAccounts = !selectingAccounts;
              if (!selectingAccounts) { selectedAccounts = []; bulkAccess = false; }
            }}>{selectingAccounts ? 'Done selecting' : 'Select members'}</Button>
            {#if selectedAccounts.length}
              <Button size="segment" emphasis="subtle" onclick={() => { bulkAccess = !bulkAccess; accountDetail = ''; editing = null; }}>
                Apply access to {selectedAccounts.length} selected
              </Button>
            {/if}
          </div>
          {#if bulkAccess}
            <AccountAccessControls selection={selectedAccounts} onclose={() => { bulkAccess = false; }}
              onchange={() => void refreshRouteDependencies(['settings'])} />
          {/if}
          {#each data.accounts.items as user (user.id)}
            {@const role = user.role === 'admin' ? 'Administrator' : 'Member'}
            {@const status = user.disabled ? 'Suspended' : user.expired ? 'Expired' : 'Active'}
            {@const name = user.settings.profile?.displayName || user.username}
            {@const opened = accountDetail === user.id || editing?.id === user.id}
            <div class="stack member">
              <AuthSurface>
                {#if selectingAccounts && user.role === 'user'}
                  <label class="menu-row member-identity">
                    <AccountIdentity {name} avatar={user.settings.profile?.avatar} detail={`${role} · ${status}`} />
                    <input type="checkbox" bind:group={selectedAccounts} value={user.id} aria-label={`Select ${user.username}`}
                      disabled={selectedAccounts.length >= 20 && !selectedAccounts.includes(user.id)} />
                  </label>
                {:else}
                  <button type="button" class="menu-row member-identity" aria-expanded={opened}
                    onclick={() => {
                      if (busy) return;
                      editing = null;
                      bulkAccess = false;
                      accountDetail = opened ? '' : user.id;
                    }}>
                    <AccountIdentity {name} avatar={user.settings.profile?.avatar} detail={`${role} · ${status}`} />
                    <span class="menu-chevron member-chevron" class:expanded={opened}><Icon name="right" size={16} /></span>
                  </button>
                {/if}
              </AuthSurface>
              {#if opened}
                <p class="small member-summary">{user.username}{user.email ? ` · ${user.email}` : ''}</p>
                <div class="row">
                  <Button size="segment" emphasis="subtle" disabled={busy} onclick={() => {
                    error = '';
                    accountDetail = '';
                    editing = { id: user.id, username: user.username, email: user.email ?? '', role: user.role,
                      disabled: user.disabled, password: '',
                      personalBitrateMbps: user.settings.personalBitrateMbps ?? data.config?.maxBitrateMbps ?? 120,
                      sharedBitrateMbps: user.settings.sharedBitrateMbps ?? 20 };
                  }}>Edit</Button>
                  {#if user.id !== viewer?.id}
                    <Button size="segment" emphasis="subtle" onclick={() => { error = ''; deleteId = user.id; }}>Delete</Button>
                  {/if}
                </div>
                {#if editing?.id === user.id}
                  {@render editMember()}
                {:else if accountDetail === user.id}
                  {#if data.installationFeatureDefaults}
                    <MemberFeaturePermissions account={user} config={data.installationFeatureDefaults} />
                  {/if}
                  <AccountAccessControls userId={user.id} onclose={() => { accountDetail = ''; }}
                    onchange={() => void refreshRouteDependencies(['settings'])} />
                {/if}
              {/if}
            </div>
          {/each}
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
              <SettingsField label="Email (optional)" stacked><input name="email" type="email" /></SettingsField>
              <SettingsChoice label="Role" options={roles} bind:value={newAccountRole}
                hint="Administrators can change installation policies and manage accounts. Members manage their own tracking and connections." />
              <Button type="submit" disabled={busy}>Create account</Button>
            </form>
          </SettingsGroup>
        {/if}
        </div>
      {:else if data.section === 'policies' && policy}
        {@const config = policy}
        <form id={draftForm} class="stack form-width" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
          <SettingsGroup label="Access & registration" id="access" icon="shield" reveal={requestedPolicy === 'access'} disabled={busy}>
            <SettingsChoice icon="shield" label="Website access" options={siteAccessOptions} bind:value={config.siteAccess}
              hint="Public profiles respect each user’s privacy settings." />
            <SettingsChoice icon="ticket" label="Registration" options={registrationOptions} bind:value={config.registrationMode} />
            <SettingsChoice icon="link" label="Required connection" options={providerOptions} bind:value={config.registrationProvider}
              hint="New accounts complete their selected imports before entering Coast. Manage providers in Integrations." />
          </SettingsGroup>
          <SettingsGroup label="Sessions" id="sessions" icon="clock" reveal={requestedPolicy === 'sessions'} disabled={busy}>
            <SettingsField label="Session lifetime in days" hint="Activity refreshes an active session using this lifetime. Applies to new sign-ins and refreshed sessions.">
              {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="365" step="1" required bind:value={config.sessionLifetimeDays} />{/snippet}
            </SettingsField>
          </SettingsGroup>
          <SettingsGroup label="Playback" id="playback-policy" icon="play" reveal={requestedPolicy === 'playback-policy'} disabled={busy}>
            <SettingsChoice icon="play" label="Delivery policy" options={deliveryOptions} bind:value={config.playbackDelivery} />
            <SettingsField label="Maximum bitrate (Mbps)" hint="Per-stream ceiling for normal playback and shared viewers. Shared links have a separate aggregate budget.">
              {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="1000" required bind:value={config.maxBitrateMbps} />{/snippet}
            </SettingsField>
            <SettingsSwitch label="Allow Jellyfin transcoding" icon="jellyfin" descriptionBelow bind:checked={config.allowTranscoding} />
          </SettingsGroup>
          <SettingsGroup label="VRChat sharing" icon="share" disabled={busy}>
            <SettingsSwitch label="H.265 VRChat sharing" icon="share" descriptionBelow bind:checked={config.allowVrchatHevc}
              description="Allow an experimental H.265 / AAC fMP4 HLS option. H.264 remains the default. Support depends on the world player and device." />
            <SettingsField label="VRChat idle timeout (minutes)" hint="How long an idle VRChat viewer keeps its stream and bandwidth reservation. Link expiration and auto-revoke can end it sooner.">
              {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="120" step="1" required bind:value={config.vrchatViewerIdleMinutes} />{/snippet}
            </SettingsField>
          </SettingsGroup>
          <SettingsGroup label="Subtitles" icon="subtitles" disabled={busy}>
            <SettingsChoice icon="subtitles" label="Default subtitle mode" options={subtitleOptions} bind:value={config.subtitleDefault} />
            <SettingsField label="Default subtitle languages" hint="List language codes in order of preference, separated by commas.">
              {#snippet children(help)}<input aria-describedby={help} bind:value={policyLanguagesText} placeholder="en, fr" />{/snippet}
            </SettingsField>
          </SettingsGroup>
          <SettingsGroup label="Metadata sources" id="metadata" icon="library" reveal={requestedPolicy === 'metadata'} disabled={busy}
            description="TMDB supplies film and TV catalogue titles and episode order. These settings control the sources for other fields. Personal choices and admin overrides still apply.">
            {#each metadataFamilies as family (family)}
              {@const preference = sourcePreference(config.metadataSource, family)}
              <SettingsChoice label={familyLabels[family]} options={metadataOptions}
                value={Array.isArray(preference) ? preference.join(',') : preference}
                onchange={value => chooseSourceOrder(family, value)} />
            {/each}
          </SettingsGroup>
          <SettingsGroup label="Artwork cache" icon="image" disabled={busy}>
            <SettingsSwitch label="Cache TMDB artwork" icon="image" descriptionBelow bind:checked={config.cacheTmdbArtwork}
              description="Save TMDB artwork on this server when viewed. Turning this off bypasses saved copies and stops new disk writes." />
            <SettingsSwitch label="Cache media server artwork" icon="server" descriptionBelow bind:checked={config.cacheServerArtwork}
              description="Save permission-checked media server artwork when viewed. Turning this off bypasses saved copies and stops new disk writes." />
          </SettingsGroup>
          <SettingsGroup label="Integrations & network" id="network" icon="server" reveal={requestedPolicy === 'network'} disabled={busy}>
            <SettingsSwitch label="Allow Trakt synchronisation" icon="trakt" descriptionBelow bind:checked={config.enableTrakt} />
            <SettingsField label="Allowed provider ports" stacked hint="Comma-separated ports (1–65535). Coast checks these when connecting to services. Active playback continues.">
              {#snippet children(help)}<input aria-describedby={help} bind:value={portsText} />{/snippet}
            </SettingsField>
            <SettingsField label="Server allowlist" stacked hint="One hostname per line. Leave empty to use approved instances.">
              {#snippet children(help)}<textarea aria-describedby={help} rows="3" bind:value={allowlistText}></textarea>{/snippet}
            </SettingsField>
          </SettingsGroup>
          <SettingsGroup label="Notifications" id="notifications" icon="bell" reveal={requestedPolicy === 'notifications'} disabled={busy}>
            <SettingsChoice icon="bell" label="Default presentation" options={notificationOptions}
              value={config.notificationLevel === 'silent' ? 'normal' : config.notificationLevel}
              onchange={value => config.notificationLevel = value} />
            <SettingsSwitch label="Allow personal toast preferences" icon="clock" descriptionBelow bind:checked={config.allowNotificationSilencing}
              description="Let users choose how long toasts stay visible through Appearance." />
          </SettingsGroup>
          <SettingsGroup label="Development" id="development" icon="sliders" reveal={requestedPolicy === 'development'} disabled={busy}>
            <SettingsSwitch label="Developer mode" icon="sliders" descriptionBelow bind:checked={config.developerMode}
              description="Pause automatic jobs, queued work and retention cleanup. Running jobs finish, and manual actions remain available." />
          </SettingsGroup>
          {@render saveControls()}
        </form>
      {:else if data.section === 'activity'}
        <div class="stack form-width">
          {#if policy}
            {@const config = policy}
            <form id={draftForm} class="stack" onsubmit={event => { event.preventDefault(); void saveDraft(); }}>
              <SettingsGroup label="Diagnostic logging" icon="list" disabled={busy}>
                <SettingsChoice icon="list" label="Log level" options={diagnosticsOptions} bind:value={config.diagnosticLevel}
                  hint="Error records failures. Warn adds recoverable problems, Info adds routine outcomes and slow requests, Debug adds lifecycle events and cancelled requests, and Trace adds playback and provider details." />
                <SettingsField label="Maximum log size (MiB)" hint="The default is 256 MiB. Coast removes the oldest application diagnostics when either retention limit is reached.">
                  {#snippet children(help)}<input aria-describedby={help} type="number" min="4" max="4096" step="1" required bind:value={config.diagnosticMaxSizeMiB} />{/snippet}
                </SettingsField>
                <SettingsField label="Maximum log age (days)" hint="The default is seven days. Lowering either limit removes older logs on the next read or write. Coast keeps security, resource and audit records separately.">
                  {#snippet children(help)}<input aria-describedby={help} type="number" min="1" max="365" step="1" required bind:value={config.diagnosticMaxAgeDays} />{/snippet}
                </SettingsField>
              </SettingsGroup>
              {@render saveControls()}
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
              {#each data.diagnostics as event}<details class="panel">
                  <summary
                    ><strong>{event.level} · {event.kind}</strong> · {event.message}<small
                      style="display:block;margin-block-start:var(--row-text-gap)"
                      >{new Date(event.createdAt).toLocaleString()}</small
                    ></summary
                  >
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
    <p class="small">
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
    <p class="small">External account deletion is not supported by the current adapters.</p>
    <div class="row">
      <Button
        danger
        disabled={busy}
        onclick={async () => {
          if (await save(`admin/users/${deleteId}`, {}, 'Account deleted.', 'DELETE')) deleteId = '';
        }}
      >Delete Coast account</Button>
      <Button disabled={busy} onclick={() => deleteId = ''}>Cancel</Button>
    </div>
  </div></Dialog
>



  </div>
{/snippet}


<style>

  .section-description { margin-block-end: var(--auth-gap); }
  .api-permissions { min-width: 0; border: 0; padding: 0; margin: 0; }
  .api-permissions > legend { margin-block-end: var(--auth-action-gap); }
  .member-identity { min-block-size: 60px; text-align: start; }
  .member-identity input { margin-inline-start: auto; flex: none; }
  .member-chevron.expanded { transform: rotate(90deg); }
  .member-summary { overflow-wrap: anywhere; }
  .save-controls {
    display: grid;
    gap: var(--auth-action-gap);
  }
  .settings-main {
    min-width: 0;
  }
  .account-note { margin-inline-start: auto; overflow-wrap: anywhere; text-align: end; }
  .health-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
  }
  .health-grid .panel {
    display: grid;
    gap: 10px;
  }
  .health-grid .panel :global(svg) {
    color: var(--muted);
  }
  .health-grid strong {
    font-size: var(--text-xl);
    font-weight: var(--weight-semibold);
    text-transform: capitalize;
  }
  .health-grid h3 {
    font-size: var(--text-sm);
    color: var(--muted);
  }
  .integration-row + .integration-row {
    margin-top: 20px;
  }
  .integration-row span:first-child {
    font-size: var(--text-sm);
  }
  pre {
    font-size: var(--text-sm);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    background: color-mix(in srgb, var(--canvas) calc(68 / 255 * 100%), transparent);
    padding: 16px;
    border-radius: 8px;
    margin-top: 20px;
  }
  summary {
    font-size: var(--text-sm);
    color: var(--muted);
  }
  @media (max-width: 800px) {
    .health-grid {
      grid-template-columns: 1fr;
    }
    .health-grid .panel {
      padding: 20px;
    }
  }
</style>
