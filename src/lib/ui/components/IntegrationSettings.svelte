<script lang="ts">
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import { reportFailure } from '#lib/ui/client-context.js';
  import { displayLabel } from '#lib/ui/labels.js';
  import { message } from '#lib/ui/client.js';
  import { useClient } from '#lib/ui/client-context.js';
  import type {SourceImpact} from '#lib/collection/source-changes.server.js';
  import Button from '#lib/ui/components/Button.svelte';
  import Dialog from '#lib/ui/components/Dialog.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { onDestroy, untrack } from 'svelte';
  import { page } from '$app/state';

  import ProviderAutomation from './ProviderAutomation.svelte';
  import type { ProviderSchedule } from '#lib/providers/schedule.js';
  import { tmdbCredential } from '#lib/providers/tmdb/credentials.js';
  import { catalogueReviewHref, integrationPageHref } from '#lib/settings/navigation.js';

  const { api, change, feedback } = useClient();

  type Instance = {
    id: string;
    provider: string;
    name: string;
    baseUrl: string;
    lanUrl?: string | null;
    managementKeyConfigured?:boolean;
    configured?: boolean;
    subtitleAuthority?:'viewer'|'server';
    enabled: boolean;
    allowPrivateNetwork: boolean;
    linkedMediaInstanceId: string | null;
    schedule: ProviderSchedule;
  };
  let {
    providers,
    experimentalGaming = false,
    experimentalComics = false,
    editId,
    onreturn,
  }: { providers: Instance[]; experimentalGaming?: boolean; experimentalComics?: boolean; editId?: string; onreturn?: () => void } = $props();
  const selected = $derived(providers.find(instance => instance.id === editId));
  let open = $state(false),
    editing = $state<Instance | null>(null),
    provider = $state('tmdb'),
    name = $state(''),
    baseUrl = $state(''),
    lanUrl = $state(''),
    subtitleAuthority = $state<'viewer'|'server'>('viewer'),
    removeJellyfinKey = $state(false),
    linked = $state(''),
    privateNetwork = $state(false),
    busy = $state(false),
    error = $state('');
  const providerChoices = $derived([
    { id: 'tmdb', label: 'TMDB', icon: 'film' },
    { id: 'jellyfin', label: 'Jellyfin', icon: 'jellyfin' },
    { id: 'trakt', label: 'Trakt', icon: 'trakt' },
    { id: 'seerr', label: 'Seerr', icon: 'seerr' },
    ...(experimentalGaming ? [{ id: 'igdb', label: 'IGDB', icon: 'gamepad' }, { id: 'steam', label: 'Steam', icon: 'steam' }] as const : []),
    ...(experimentalComics ? [{ id: 'comic-vine', label: 'Comic Vine', icon: 'library' }] as const : []),
  ] as const);
  const subtitleChoices = [
    { id: 'viewer', label: 'Use the viewer’s Jellyfin permissions' },
    { id: 'server', label: 'Use the Jellyfin server API key' },
  ] as const;
  let replaceCredentials = $state(false);
  let openedEditId: string | undefined;
  const hasCredentials = $derived(editing?.provider === 'jellyfin' ? !!editing.managementKeyConfigured : !!editing?.configured);
  $effect(() => {
    if (!editId) { openedEditId = undefined; return; }
    if (editId === openedEditId) return;
    const instance = editId === 'new' ? null : selected;
    if (editId === 'new') {
      openedEditId = editId;
      untrack(() => edit(null));
      return;
    }
    if (!instance) return;
    openedEditId = editId;
    untrack(() => edit(instance));
  });
  let changing=$state<Instance|null>(null),impact=$state<SourceImpact|null>(null);
  let deleting = $state<Instance | null>(null);
  type SubtitleReview={itemId:string;sourceId:string;fingerprint:string;label:string;title:string};
  const subtitleReview=createResource<SubtitleReview[]>([]);
  onDestroy(subtitleReview.dispose);
  let reviewInstance=$state<Instance|null>(null),removingSubtitle=$state<SubtitleReview|null>(null);
  async function reviewSubtitles(instance:Instance){
    if(reviewInstance?.id!==instance.id)subtitleReview.replace([]);
    removingSubtitle=null;
    reviewInstance=instance;
    await subtitleReview.load(signal=>api(`providers/${instance.id}/subtitle-review`,undefined,'GET',{signal}));
  }
  async function removeSubtitle() {
    if(!reviewInstance||!removingSubtitle||busy)return;
    const instance=reviewInstance;
    const {itemId,sourceId,fingerprint}=removingSubtitle;
    busy=true;
    try{
      await api(`providers/${instance.id}/subtitle-review`,{itemId,sourceId,fingerprint},'POST');
      feedback.notify('Subtitle removed from Jellyfin.');
      await reviewSubtitles(instance);
    }catch(cause){feedback.failure(message(cause));}
    finally{busy=false;}
  }
  function edit(instance: Instance | null) {
    editing = instance;
    replaceCredentials = false;
    provider = instance?.provider ?? 'tmdb';
    name = instance?.name ?? '';
    baseUrl = instance?.baseUrl ?? '';
    lanUrl = instance?.lanUrl ?? '';
    subtitleAuthority = instance?.subtitleAuthority ?? 'viewer';
    removeJellyfinKey = false;
    linked = instance?.linkedMediaInstanceId ?? '';
    privateNetwork = instance?.allowPrivateNetwork ?? false;
    error = '';
    open = true;
  }
  async function save(form: HTMLFormElement) {
    if (busy) return;
    if (provider === 'seerr' && !linked) {
      error = 'Choose the Jellyfin server associated with Seerr.';
      return;
    }
    busy = true;
    error = '';
    try {
      const fields = Object.fromEntries(new FormData(form));
      const secrets = Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== '')
      );
      delete secrets.tmdbCredential;
      await change('providers', {
        ...secrets,
        ...(provider === 'tmdb' ? tmdbCredential(fields.tmdbCredential) : {}),
        id: editing?.id,
        provider,
        name,
        baseUrl: ['jellyfin', 'seerr'].includes(provider) ? baseUrl : undefined,
        lanUrl: provider === 'jellyfin' ? lanUrl : undefined,
        subtitleAuthority: provider === 'jellyfin' ? subtitleAuthority : undefined,
        removeJellyfinKey: provider === 'jellyfin' ? removeJellyfinKey : undefined,
        linkedMediaInstanceId: linked || undefined,
        allowPrivateNetwork: privateNetwork,
      });
      feedback.notify(
        editing ? 'Integration saved.' : ['jellyfin', 'trakt', 'steam'].includes(provider)
          ? 'Integration added. Link your account in Connections.' : 'Integration added.'
      );
      open = false;
      form.reset();
      if (editId === 'new') onreturn?.();
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }
  async function toggle(instance: Instance,approved=false) {
    if (busy) return;
    busy = true;
    error = '';
    try {
      if(instance.provider==='jellyfin'&&instance.enabled&&!approved){impact=await api(`providers/${instance.id}/instance-source-preview`,undefined,'GET');changing=instance;return;}
      await change(`providers/${instance.id}/${instance.enabled ? 'disable' : 'enable'}`, {previewId:impact?.id});
      changing=null;impact=null;
      feedback.notify(`${instance.name} ${instance.enabled ? 'disabled' : 'enabled'}.`);
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }
  async function remove(instance: Instance, approved = false) {
    if (busy) return;
    busy = true;
    error = '';
    try {
      if (!approved) {
        impact = instance.provider === 'jellyfin'
          ? await api(`providers/${instance.id}/instance-source-preview`, undefined, 'GET') : null;
        deleting = instance;
        return;
      }
      await change(`providers/${instance.id}`, { previewId: impact?.id }, 'DELETE');
      deleting = null;
      impact = null;
      feedback.notify(`${instance.name} deleted.`);
      onreturn?.();
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }

  reportFailure(()=>error);
</script>

{#if onreturn}
  <div class="settings-sections form-width">
    {#if editId === 'new'}
      {@render editor()}
    {:else if selected}
      {@render serviceDetails(selected)}
      {#if selected.provider === 'jellyfin' || selected.provider === 'trakt'}
        <AuthSurface>
          <a class="menu-row integration-summary" href={catalogueReviewHref(selected.provider, selected.id)}>
            <Icon name="library" size={16} />
            <span class="menu-row-copy">Unmatched {displayLabel(selected.provider)} items</span>
            <span class="menu-chevron"><Icon name="right" size={16} /></span>
          </a>
        </AuthSurface>
      {/if}
    {:else if editId}
      <p class="settings-field-help">This integration is no longer available.</p>
    {:else}
      <AuthSurface>
        <a class="menu-row" href={integrationPageHref('new')}><Icon name="plus" size={16} />Add integration
          <span class="menu-chevron"><Icon name="right" size={16} /></span>
        </a>
      </AuthSurface>
      <SettingsGroup inline label="Configured services">
        {#if providers.length}
          <AuthSurface>
            {#each providers as instance (instance.id)}
              <a class="menu-row integration-summary" href={integrationPageHref(instance.id)}>
                <Icon name={providerChoices.find(choice => choice.id === instance.provider)?.icon ?? 'server'} size={16} />
                <span class="menu-row-copy">{instance.name}</span>
                <span class="menu-row-note">{instance.enabled ? 'Enabled' : 'Disabled'}</span>
                <span class="menu-chevron"><Icon name="right" size={16} /></span>
              </a>
            {/each}
          </AuthSurface>
        {:else}
          <p class="settings-field-help">No integrations configured.</p>
        {/if}
      </SettingsGroup>
    {/if}
  </div>
{:else}
<div class="settings-sections form-width">
  <div class="row">
    <Button size="segment" disabled={busy} icon="plus" onclick={() => edit(null)}>Add integration</Button>
  </div>
  {#if open && !editing}
    <section class="stack" aria-label="Add an integration">{@render editor()}</section>
  {/if}
  <SettingsGroup label="Configured services" icon="server" reveal={!!(open && editing || reviewInstance)}>
    {#each providers as instance (instance.id)}
      <section class="stack" aria-label={instance.name}>
        {@render serviceDetails(instance)}
      </section>
    {:else}<p class="settings-field-help">No integrations configured.</p>
    {/each}
  </SettingsGroup>
</div>

{/if}

{#snippet serviceDetails(instance: Instance)}
  <AuthSurface>
    <div class="menu-row integration-summary">
      <Icon name={providerChoices.find(choice => choice.id === instance.provider)?.icon ?? 'server'} size={16} />
      <span class="menu-row-copy">{instance.name}</span>
      <span class="menu-row-note">{instance.enabled ? 'Enabled' : 'Disabled'}</span>
      <Button menu
        label={`${instance.name} integration actions`}
        disabled={busy}
      >
        <Button item icon="settings" keepOpen={false} onclick={() => edit(instance)}
          >Edit integration</Button>
        {#if instance.enabled&&instance.managementKeyConfigured}
          <Button item keepOpen={false} onclick={()=>void reviewSubtitles(instance)}>Review subtitle downloads</Button>
        {/if}
        <Button item
          icon={instance.enabled ? 'pause' : 'play'}
          keepOpen={false}
          onclick={() => void toggle(instance)}
          >{instance.enabled ? 'Disable integration' : 'Enable integration'}</Button>
        <div class="menu-divider" role="separator"></div>
        <Button item danger keepOpen={false} onclick={() => void remove(instance)}
          >Delete integration</Button>
      </Button>
    </div>
  </AuthSurface>
  <p class="settings-field-help">
    {displayLabel(instance.provider)} · {instance.baseUrl}<br />
    {instance.provider === 'comic-vine'
      ? instance.enabled ? 'Used on demand for comic search and metadata.' : 'Comic discovery is disabled. Saved metadata and reading progress are retained.'
      : instance.enabled
      ? 'Available to users.'
      : 'Hidden from personal connections. Existing tracking data is retained.'}
    {#if instance.provider !== 'comic-vine'}Disabling stops new provider actions; queued work may fail until enabled again.{/if}
  </p>
  {#if open && editing?.id === instance.id}
    <section class="stack" aria-label="Edit integration">{@render editor()}</section>
  {/if}
  {#if reviewInstance?.id === instance.id}
    <section class="stack" aria-label="Subtitle downloads">{@render subtitleDownloads()}</section>
  {/if}
  <ProviderAutomation {instance} />
{/snippet}

{#snippet subtitleDownloads()}
  <div class="stack">
    {#if removingSubtitle}
      <p>Remove {removingSubtitle.label} for {removingSubtitle.title} from Jellyfin? This removes the subtitle for every viewer. Confirm it is broken before removing it.</p>
      <div class="row">
        <Button danger disabled={busy} onclick={()=>void removeSubtitle()}>Remove subtitle</Button>
        <Button disabled={busy} onclick={()=>{removingSubtitle=null;}}>Cancel</Button>
      </div>
    {:else if subtitleReview.busy}
      <p role="status">Checking subtitle downloads…</p>
    {:else if subtitleReview.error}
      <p role="status">{subtitleReview.error}</p>
    {:else if subtitleReview.data.length}
      <p>These Coast downloads failed to load. A network interruption can also cause a load failure.</p>
      {#each subtitleReview.data as track (`${track.itemId}:${track.sourceId}:${track.fingerprint}`)}
        <div class="spread"><span>{track.title} · {track.label}</span><Button emphasis="subtle" onclick={()=>{removingSubtitle=track;}}>Review removal</Button></div>
      {/each}
    {:else}
      <p>No subtitle downloads need review.</p>
    {/if}
  </div>
  <Button size="segment" emphasis="subtle" disabled={busy}
    onclick={() => { reviewInstance=null; removingSubtitle=null; subtitleReview.cancel(); }}>Close subtitle downloads</Button>
{/snippet}
<Dialog open={!!changing} onclose={()=>changing=null} title="Disable this Collection source?">
  <div class="stack"><p>Existing tracking stays in Coast. Remote Trakt entries stay until their owner approves cleanup.</p>

    {#each impact?.accounts??[] as account}<h3>{account.username}</h3><p>{account.removals.length} potential removals{account.uncertain?' · uncertain coverage or delivery':''} · {account.unresolved.length} unresolved identities.</p><ul>{#each account.removals.slice(0,60) as item}<li>{item.title}</li>{/each}</ul>{/each}
    {#if !impact?.accounts.length}<p>No active Trakt Collection export depends on this source.</p>{/if}
    <div class="row"><Button danger disabled={busy} onclick={()=>changing&&toggle(changing,true)}>Disable and leave Trakt entries</Button><Button  disabled={busy} onclick={()=>changing=null}>Keep enabled</Button></div>
  </div>
</Dialog>
<Dialog open={!!deleting} onclose={() => { if (!busy) { deleting = null; impact = null; } }} title="Delete integration?">
  <div class="stack">
    <p>Delete {deleting?.name} and its account connections for everyone? Local titles, tracking and history stay in Coast. To use this integration again, add it and reconnect your accounts.</p>
    {#if deleting?.provider === 'jellyfin'}
      <p>Remote Trakt entries stay until their owner approves cleanup.</p>
      {#each impact?.accounts ?? [] as account}
        <h3>{account.username}</h3>
        <p>{account.removals.length} potential removals{account.uncertain ? ' · uncertain coverage or delivery' : ''} · {account.unresolved.length} unresolved identities.</p>
        <ul>{#each account.removals.slice(0,60) as item}<li>{item.title}</li>{/each}</ul>
      {/each}
    {/if}

    <div class="row">
      <Button danger disabled={busy} onclick={() => deleting && remove(deleting, true)}>Delete integration</Button>
      <Button disabled={busy} onclick={() => { deleting = null; impact = null; }}>Cancel</Button>
    </div>
  </div>
</Dialog>
{#snippet editor()}
  {#key `${open}:${editing?.id ?? 'new'}:${provider}`}
    <form
      class="stack"
      onsubmit={(event) => {
        event.preventDefault();
        void save(event.currentTarget);
      }}
    >

      <SettingsChoice label="Provider" options={providerChoices} bind:value={provider} disabled={!!editing || busy} />
      <SettingsField label="Display name">
        <input bind:value={name} required maxlength="100" placeholder={provider === 'jellyfin' ? 'Home library' : provider.toUpperCase()} />
      </SettingsField>
      {#if provider === 'jellyfin' || provider === 'seerr'}
        <SettingsField label="Server URL" stacked hint={editing ? 'Add a new integration to connect a different server.' : undefined}>
          {#snippet children(help)}
            <input aria-describedby={help} bind:value={baseUrl} type="url" readonly={!!editing}
              placeholder={provider === 'jellyfin' ? 'http://jellyfin:8096' : 'http://seerr:5055'} required />
          {/snippet}
        </SettingsField>
        <SettingsSwitch label="Allow private network address" descriptionBelow bind:checked={privateNetwork} />
      {/if}
      {#if provider === 'jellyfin'}
        <SettingsField label="LAN URL (optional)" stacked hint="Used by the Coast server for this Jellyfin instance. Keep the public URL above. Playback quality limits still apply to every viewer.">
          {#snippet children(help)}<input aria-describedby={help} bind:value={lanUrl} type="url" placeholder="http://192.168.0.18:8096" />{/snippet}
        </SettingsField>
      {/if}
      {#if hasCredentials && !replaceCredentials}
        <div class="credential-state">
          <Icon name="key" size={16} />
          <span>Configured</span>
          <Button size="segment" emphasis="subtle" disabled={busy || removeJellyfinKey} onclick={() => replaceCredentials = true}>
            {provider === 'trakt' || provider === 'igdb' ? 'Replace credentials' : 'Replace key'}
          </Button>
        </div>
      {/if}
      {#if provider === 'jellyfin'}
        {#if !hasCredentials || replaceCredentials}
        <SettingsField label="Jellyfin server API key"
          hint={`${editing?.managementKeyConfigured ? 'Leave blank to keep the current key.' : 'Optional.'} Create a key in Jellyfin Dashboard → API Keys. The key has server-wide admin access. Coast verifies it when you save.`}>
          {#snippet children(help)}<input aria-describedby={help} name="apiKey" type="password" autocomplete="off" disabled={removeJellyfinKey} />{/snippet}
        </SettingsField>
        {/if}
        {#if editing?.managementKeyConfigured}
          <p class="settings-field-help">Replacing this key requires new codes for unclaimed managed invites. Existing accounts keep their personal connections.</p>
        {/if}
        {#if editing?.managementKeyConfigured}<SettingsSwitch label="Remove the current key" descriptionBelow bind:checked={removeJellyfinKey} />{/if}
        <SettingsChoice label="Subtitle search and downloads" icon="subtitles" options={subtitleChoices}
          bind:value={subtitleAuthority} disabled={removeJellyfinKey || busy}
          hint="Viewers can search or download subtitles for media they can play. Jellyfin needs a configured subtitle provider." />
      {/if}
      {#if editing && replaceCredentials && provider !== 'jellyfin'}<p class="settings-field-help">
          Leave credential fields empty to keep the current credentials.
        </p>{/if}
      {#if !hasCredentials || replaceCredentials}
      {#if provider === 'tmdb'}
        <SettingsField label="TMDB API key or read access token" hint="From your TMDB account’s API settings.">
          {#snippet children(help)}<input aria-describedby={help} name="tmdbCredential" type="password" autocomplete="off" maxlength="4096" required={!editing} />{/snippet}
        </SettingsField>
      {:else if provider === 'steam'}
        <SettingsField label="Steam Web API key" hint="From Steam’s Web API key settings. Account linking uses Steam’s sign-in page. Private game data remains unavailable.">
          {#snippet children(help)}<input aria-describedby={help} name="apiKey" type="password" autocomplete="off" required={!editing} />{/snippet}
        </SettingsField>
      {:else if provider === 'comic-vine'}
        <SettingsField label="Comic Vine API key" hint="Metadata only. Comic Vine permits non-commercial use only.">
          {#snippet children(help)}<input aria-describedby={help} name="apiKey" type="password" autocomplete="off" required={!editing} />{/snippet}
        </SettingsField>
        <p class="settings-field-help"><a href="https://comicvine.gamespot.com/api/" target="_blank" rel="noreferrer">API terms and key</a></p>
      {:else if provider === 'trakt' || provider === 'igdb'}
        <SettingsField label={provider === 'igdb' ? 'Twitch client ID' : 'Application client ID'} stacked
          hint={provider === 'trakt' ? `Register ${page.url.origin}/connections/trakt/callback as the redirect URI using your HTTPS Coast address.` : undefined}>
          <input name="clientId" autocomplete="off" required={!editing} />
        </SettingsField>
        {#if provider === 'igdb'}
          <SettingsField label="Twitch client secret" hint="Use credentials from your Twitch developer application. Coast verifies them with IGDB.">
            {#snippet children(help)}<input aria-describedby={help} name="clientSecret" type="password" autocomplete="off" required={!editing} />{/snippet}
          </SettingsField>
        {/if}
      {:else if provider === 'seerr'}
        <SettingsField label="Seerr API key">
          <input name="apiKey" type="password" autocomplete="off" required={!editing} />
        </SettingsField>
      {/if}
      {/if}
      {#if provider === 'seerr'}
        <SettingsChoice label="Associated Jellyfin server" icon="jellyfin" bind:value={linked}
          options={[{ id: '', label: 'Choose a server' }, ...providers.filter(instance => instance.provider === 'jellyfin')
            .map(instance => ({ id: instance.id, label: instance.name }))]} disabled={busy} />
      {/if}
      <Button type="submit" disabled={busy || provider === 'seerr' && !linked}
        >{busy ? 'Saving…' : editing ? 'Save integration' : 'Add integration'}</Button
      >
    </form>
  {/key}
<Button size="segment" emphasis="subtle" disabled={busy} onclick={() => editId === 'new' ? onreturn?.() : open = false}>Cancel</Button>
{/snippet}

<style>
  .integration-summary .menu-row-copy { flex: 1; overflow-wrap: anywhere; }
  .integration-summary .menu-row-note { flex: none; }
  .credential-state {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--auth-action-gap);
    min-block-size: var(--segment-height);
    padding-inline: var(--settings-row-inset, var(--auth-action-gap));
    border-radius: var(--glass-surface-radius);
    background: var(--inset-control-fill);
    color: var(--menu-row-ink);
    font-size: var(--text-sm);
  }
</style>
