<script lang="ts">
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import JellyfinFields from '#lib/auth/ui/JellyfinFields.svelte';
  import ServiceDisclosure from '#lib/auth/ui/ServiceDisclosure.svelte';
  import ServiceHeader from '#lib/auth/ui/ServiceHeader.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import OperationProgress from '#lib/ui/components/OperationProgress.svelte';
  import { reportFailure } from '#lib/ui/client-context.js';
  import CollectionProjectionSettings from './CollectionProjectionSettings.svelte';
  import AccessFields from '#lib/providers/trakt/AccessFields.svelte';
  import { initialTraktSync, traktPreferences } from '#lib/providers/trakt/access.js';
  import type {SourceImpact} from '#lib/collection/source-changes.server.js';
  import { untrack } from 'svelte';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { message } from '#lib/ui/client.js';
  import { useClient } from '#lib/ui/client-context.js';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import Dialog from '#lib/ui/components/Dialog.svelte';

  const { api, change, preview, feedback } = useClient();
  const notifyAction=feedback.notify;

  let {
    provider,
    sources = [],
    dynamicCollectionExports = [],
    standalone = false,
  }: {
    sources?: {id:string;name:string}[];
    dynamicCollectionExports?: string[];
    standalone?: boolean;
    provider: {
      id: string;
      name: string;
      provider: string;
      configured: boolean;
      managedReconnect?: boolean;
      connection: {
        id: string;
        accountGeneration?: string;
        username: string | null;
        status: string;
        settings: Record<string, unknown>;
      } | null;
    };
  } = $props();
  const serviceId = $props.id();
  let expanded = $state(false);
  let visited = $state(false);
  const service = $derived(provider.provider === 'jellyfin' || provider.provider === 'trakt' ||
    provider.provider === 'seerr' || provider.provider === 'steam' ? provider.provider : undefined);
  const serviceIcon = $derived(provider.provider === 'comic-vine' ? 'library' : 'link');
  const connectionNote = $derived(provider.connection?.status === 'connected' ? 'Connected' : 'Not connected');

  function toggleService() {
    expanded = !expanded;
    if (expanded) visited = true;
  }

  let error = $state(''),
    busy = $state(false),
    username = $state(''),
    password = $state(''),
    disconnect = $state(false);
  type Scan = {
    state: string;
    processed: number;
    total: number | null;
    phase: string;
    error: string | null;
    attempts: number;
  };
  const scanStatus = createResource<Scan | null>(null);
  const scan = $derived(scanStatus.data);
  const sourceId = $derived(provider.provider === 'jellyfin' && provider.connection?.status === 'connected'
    ? provider.connection.id : undefined);
  const sourceGeneration = $derived(sourceId ? provider.connection?.accountGeneration : undefined);
  let sourceImpact=$state<SourceImpact|null>(null);
  async function prepareDisconnect(){sourceImpact=null;error='';busy=true;try{if(provider.provider==='jellyfin')sourceImpact=await api(`providers/${provider.connection!.id}/source-preview`,undefined,'GET');disconnect=true;}catch(e){error=message(e);}finally{busy=false;}}
  const scanning = $derived(scan?.state === 'pending' || scan?.state === 'running');
  const scanPercent = $derived(
    scan?.total ? Math.min(100, Math.floor((scan.processed / scan.total) * 100)) : null
  );

  $effect(() => {
    sourceId;
    sourceGeneration;
    untrack(() => scanStatus.replace(null));
  });

  $effect(() => {
    const connectionId = sourceId;
    sourceGeneration;
    if (!connectionId || (!standalone && !expanded)) return;

    let lastRefresh = -Infinity;
    async function poll() {
      if (document.hidden || scanStatus.busy || (!scanning && Date.now() - lastRefresh < 15000)) return;
      try {
        await scanStatus.load(signal => api<Scan | null>(`providers/${connectionId}/scan`, undefined, 'GET', { signal }));
      } finally {
        lastRefresh = Date.now();
      }
    }

    untrack(() => void poll());
    if (preview) return scanStatus.cancel;
    const timer = setInterval(poll, 2000);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
      scanStatus.cancel();
    };
  });
  let initialized = '';
  let liveRead=$state(untrack(()=>provider.connection?.settings.liveRead!==false));
  let syncWatchRemovals = $state(untrack(() => provider.connection?.settings.syncWatchRemovals === true));
  let reconcileTracking=$state(untrack(()=>provider.connection?.settings.reconcileTracking===true));
  let importPlayback = $state(
    untrack(() => provider.connection?.settings.importPlayback !== false)
  );
  function direction(importing:boolean,exporting:boolean){
    return importing ? exporting?'Two-way':'Import only' : exporting?'Export only':'Off';
  }
  const savedSync = $derived(traktPreferences(provider.connection?.settings ?? {}));
  let linkSync = $state(initialTraktSync());
  let traktSync = $state(untrack(() => structuredClone(savedSync)));
  $effect(() => {
    const key = `${provider.connection?.id}:${provider.connection?.status}:${provider.connection?.accountGeneration}:${JSON.stringify(savedSync)}`;
    if (key === initialized) return;
    initialized = key;
    traktSync = structuredClone(savedSync);
    if(provider.connection?.settings.historyPending===true)traktSync.export.history=true;
    if (provider.provider === 'trakt')
      linkSync = provider.connection?.username ? structuredClone(savedSync) : initialTraktSync();
    liveRead = provider.connection?.settings.liveRead !== false;
    importPlayback = provider.connection?.settings.importPlayback !== false;
    reconcileTracking = provider.connection?.settings.reconcileTracking === true;
    syncWatchRemovals = provider.connection?.settings.syncWatchRemovals === true;
  });
  async function action<T = unknown>(path: string, body: unknown = {}, label?: string) {
    if (busy) return;
    error = '';
    busy = true;
    try {
      const result = await change<T>(path, body);
      if (label && !preview) notifyAction(label);
      return { result };
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }
  async function connect() {
    await action(
      provider.managedReconnect ? 'providers/jellyfin/reconnect' : 'providers/jellyfin',
      provider.managedReconnect ? { instanceId: provider.id } : { instanceId: provider.id, username, password },
      'Jellyfin connected.'
    );
    password = '';
  }
  async function startSteam() {
    const result=await action<{url:string}>('providers/steam/start',{instanceId:provider.id});
    if(result && !preview)window.location.assign(result.result.url);
  }
  let steamImports=$state({importOwned:true,importPlaytime:true,importAchievements:true});
  $effect(()=>{const settings=provider.connection?.settings;steamImports={importOwned:settings?.importOwned!==false,importPlaytime:settings?.importPlaytime!==false,importAchievements:settings?.importAchievements!==false};});
  async function start() {
    if (busy) return;
    busy = true;
    error = '';
    try {
      const authorization=await change<{url:string}>('providers/trakt/start',{instanceId:provider.id,traktSync:linkSync});
      if(!preview)window.location.assign(authorization.url);
    }catch(cause){error=message(cause);}
    finally{busy=false;}
  }
  async function initialFill(service:'Trakt'|'Jellyfin') {
    const account=provider.connection!;
    const response=await action<{id:string;destination:string;eligible:number;existing:number;undated:number;conflicts:number;waiting:number}>(
      `providers/${account.id}/history-preview`,{accountGeneration:account.accountGeneration});
    if(!response)return;
    const p=response.result;
    const scope=service==='Trakt'
      ? `${p.eligible} dated plays from all Coast sources to check. ${p.existing} linked plays and ${p.undated} undated plays will be skipped. Enable multiple plays in Trakt first. Otherwise a rewatch can replace an earlier play.`
      : `${p.eligible} available titles to check. ${p.waiting} will wait for availability. Coast fills empty tracking fields and sends watched status, verified play count and the latest known date. Individual dates stay in Coast.`;
    if(window.confirm(`Sync Coast history with ${service} account ${p.destination}?\n\n${scope}\n\n${p.conflicts} known conflicts. Coast checks the destination before writing, skips conflicts and syncs future changes automatically.`))return p.id;
  }
  async function saveJellyfinSync(){
    const account=provider.connection!;
    const enabled=reconcileTracking;
    const initial=enabled&&account.settings.historyApproved!==true;
    const previewId=initial?await initialFill('Jellyfin'):undefined;
    if(initial&&!previewId)return;
    return action(`providers/${account.id}/reconciliation`,{enabled,accountGeneration:account.accountGeneration,previewId},'Tracking preference saved.');
  }
  async function saveTraktSync() {
    const account=provider.connection!;
    const selection=$state.snapshot(traktSync);
    const initial=selection.export.history&&account.settings.historyApproved!==true;
    const previewId=initial?await initialFill('Trakt'):undefined;
    if(initial&&!previewId)return;
    return action(`providers/${account.id}/sync`,{traktSync:selection,accountGeneration:account.accountGeneration,previewId},'Sync preferences saved.');
  }
  reportFailure(()=>error);
  reportFailure(()=>scanStatus.error ? `Could not refresh scan progress: ${scanStatus.error}` : scan?.state === 'failed' ? scan.error : '');
</script>

{#snippet settingsGroup(rows: import('svelte').Snippet)}<AuthSurface>{@render rows()}</AuthSurface>{/snippet}
{#snippet controls()}
  {#if provider.connection?.status === 'connected'}<p class="settings-field-help">
      Connected as {provider.connection.username}
      {#if provider.provider==='trakt'}
        · {direction(Object.values(savedSync.import).some(Boolean),Object.values(savedSync.export).some(Boolean))}
      {:else if provider.provider==='jellyfin'}
        · {direction(provider.connection.settings.importPlayback!==false,provider.connection.settings.reconcileTracking===true)} for automatic tracking
      {:else if provider.provider==='steam'}
        · {Object.values(steamImports).some(Boolean)?'Import only':'Off'}
      {/if}
    </p>
    {#if provider.provider === 'jellyfin'}<div class="stack">
        <SettingsSwitch descriptionBelow label="Import playback activity" icon="download" bind:checked={importPlayback} disabled={busy}
          description="Import watched status, resume progress and favourites from Jellyfin. Turning this off keeps previously imported activity." />
        <div>
          <Button

            disabled={busy}
            onclick={() =>
              action(
                `providers/${provider.connection!.id}/playback-import`,
                {
                  enabled: importPlayback,
                },
                'Playback import preference saved.'
              )}>Save import preference</Button
          >
        </div>
        <p class="settings-field-help">
          When enabled, scheduled sync imports playback activity. Review unresolved differences in Sync conflicts.
        </p>
        <SettingsSwitch descriptionBelow label="Fill missing tracking in Jellyfin" icon="jellyfin" bind:checked={reconcileTracking} disabled={busy}
          description="Send Coast tracking to Jellyfin when a title becomes available and its tracking fields are empty. Existing plays and resume positions are kept for review." />
        <div><Button  disabled={busy} onclick={saveJellyfinSync}>Save tracking preference</Button></div>
        <SettingsSwitch descriptionBelow label="Sync confirmed watch removals to Jellyfin" icon="history" bind:checked={syncWatchRemovals} disabled={busy} />
        <div><Button disabled={busy} onclick={()=>action(`providers/${provider.connection!.id}/watch-removals`,
          {enabled:syncWatchRemovals,accountGeneration:provider.connection!.accountGeneration},
          'Watch removal preference saved.')}>Save watch removal preference</Button></div>
      </div>{/if}
    {#if ['jellyfin','steam'].includes(provider.provider)}<div class="stack"><SettingsSwitch descriptionBelow label="Read live activity" icon="broadcast" bind:checked={liveRead} disabled={busy} /><div><Button disabled={busy} onclick={()=>action(`providers/${provider.connection!.id}/live-read`,{enabled:liveRead},'Live activity preference saved.')}>Save live activity preference</Button></div></div>{/if}
    {#if provider.provider === 'steam'}<div class="stack">
      <SettingsSwitch descriptionBelow label="Add owned games to Collection" icon="collection" bind:checked={steamImports.importOwned}
        description="Add owned Steam games to your Coast Collection, including games you haven’t installed." disabled={busy} />
      <SettingsSwitch descriptionBelow label="Import Steam playtime totals" icon="clock" bind:checked={steamImports.importPlaytime}
        description="Import totals without creating play sessions. Turning this off keeps previously imported totals." disabled={busy} />
      <SettingsSwitch descriptionBelow label="Import Steam achievements" icon="checkCircle" bind:checked={steamImports.importAchievements}
        description="Keep achievement progress up to date. You keep previously imported progress when you turn this off." disabled={busy} />

      <div><Button disabled={busy} onclick={()=>action(`providers/${provider.connection!.id}/steam-imports`,steamImports,'Steam import preferences saved.')}>Save import preferences</Button></div>
    </div>{/if}
    {#if provider.provider === 'trakt'}
      <AccessFields bind:sync={traktSync} disabled={busy} group={settingsGroup} standalone />
      <div class="row">
        <Button disabled={busy} onclick={saveTraktSync}>Save sync preferences</Button>
      </div>
      <p class="settings-field-help">
        {#if provider.connection.settings.historyPending || (savedSync.export.history && !provider.connection.settings.historyApproved)}Save to preview history for this account. History export is paused until you confirm.{:else}Coast keeps track of which activity came from Trakt.{/if}
      </p>
      {#if savedSync.export.collection && traktSync.export.collection}
        {#key provider.connection.accountGeneration}<CollectionProjectionSettings connectionId={provider.connection.id} settings={provider.connection.settings} {sources} />{/key}
      {:else}
        <p class="settings-field-help">Turn on Export for Collection and save to choose which items Coast sends to Trakt.</p>
      {/if}
    {/if}
    {#if provider.provider === 'jellyfin' && scan}
      <div class="scan-status" role="status" aria-live="polite">
        <div class="spread small">
          <strong>
            {scan.state === 'pending'
              ? scan.attempts
                ? 'Sync waiting to retry'
                : 'Sync queued'
              : scan.state === 'running'
                ? scan.phase === 'reconciling'
                  ? 'Finishing activity sync'
                  : 'Syncing activity'
                : scan.state === 'succeeded'
                  ? 'Activity sync complete'
                  : scan.state === 'failed'
                    ? 'Activity sync failed'
                    : 'Activity sync cancelled'}
          </strong>{#if scan.total !== null}<span
              >{scan.processed.toLocaleString()} / {scan.total.toLocaleString()}{#if scanning && scanPercent !== null}
                · {scanPercent}%{/if}</span
            >{:else if scanning}<span>{scan.processed.toLocaleString()} items processed</span>{/if}
        </div>
        {#if scanning}<OperationProgress label="Activity sync progress" processed={scan.processed} total={scan.total} />{/if}
      </div>
    {/if}

    <div class="row">
      <Button
        size="segment"
        disabled={busy}
        onclick={() => {
          error = '';
          void prepareDisconnect();
        }}>Disconnect</Button
      >
    </div>{:else if provider.provider === 'jellyfin'}<form
      class="stack"
      onsubmit={(e) => {
        e.preventDefault();
        void connect();
      }}
    >
      {#if dynamicCollectionExports.length}<p class="settings-field-help">Collection export impact: {dynamicCollectionExports.join(', ')} will include this linked source after your access is assessed. Additions and unavailable identities are unresolved until user sync completes. Existing Trakt entries stay until cleanup is reviewed.</p>{/if}
      {#if !provider.managedReconnect}<AuthSurface><JellyfinFields mode="credentials" bind:jellyfinName={username} bind:jellyfinPassword={password} /></AuthSurface>{/if}
      <Button type="submit" size="segment" disabled={busy}
        >{busy ? 'Connecting…' : provider.managedReconnect ? 'Reconnect Jellyfin' : 'Connect Jellyfin'}</Button
      >
    </form>{:else if provider.provider === 'steam'}<p class="settings-field-help">Link your Steam account using Steam’s sign-in page. Game details must be readable for imports; signing in does not override Steam privacy.</p><Button disabled={busy||!provider.configured} onclick={startSteam}>Connect Steam</Button>{:else if provider.provider === 'trakt'}<AccessFields bind:sync={linkSync} disabled={busy || !provider.configured} group={settingsGroup} standalone /><Button disabled={busy || !provider.configured} onclick={start}
        >Connect Trakt</Button
      >{:else}<p class="settings-field-help">
      {#if provider.provider === 'seerr'}Your account is linked through the associated Jellyfin server. Connect Jellyfin to request titles.
      {:else}This service supplies catalogue metadata for the installation.{/if}
    </p>{/if}
{/snippet}

{#if standalone}
  <div class="stack">{@render controls()}</div>
{:else}
<section class="connection-service">
  {#if service}
    <ServiceHeader provider={service} activateLabel={provider.name} id={`${serviceId}-label`} note={connectionNote}
      username={provider.connection?.username ?? ''} expanded={expanded} controls={serviceId}
      onactivate={toggleService} />
  {:else}
    <AuthSurface>
      <button type="button" class="menu-row service-trigger" aria-expanded={expanded} aria-controls={serviceId}
        onclick={toggleService}>
        <Icon name={serviceIcon} size={16} />
        <span class="service-name">{provider.name}</span>
        <span class="menu-row-note">{connectionNote}</span>
        <span class="service-chevron" class:expanded><Icon name="right" size={16} /></span>
      </button>
    </AuthSurface>
  {/if}
  <ServiceDisclosure id={serviceId} {expanded} liveBackdrop>
    {#if visited}<div class="stack">{@render controls()}</div>{/if}
  </ServiceDisclosure>
</section>
{/if}
<Dialog bind:open={disconnect} title="Disconnect this account?"
  ><div class="stack">
    <p>
      Your imported tracking data stays in Coast. Pending external actions for this connection will
      be cancelled.
    </p>
    {#if sourceImpact?.accounts.length}<h3>Collection export impact</h3>{#each sourceImpact.accounts as account}<p>{account.removals.length} potential removals{account.uncertain?' · uncertain coverage or delivery':''} · {account.unresolved.length} unresolved identities.</p><ul>{#each account.removals.slice(0,60) as item}<li>{item.title}</li>{/each}</ul>{/each}<p class="small">Remote entries stay. Review Trakt Collection in Connections to approve removal after a fresh remote read.</p>{/if}
    <div class="row">
      <Button
        danger
        disabled={busy}
        onclick={async () => {
          if (
            await action(
              `providers/${provider.connection!.id}/disconnect`,
              {previewId:sourceImpact?.id},
              'Account disconnected. Tracking data retained.'
            )
          )
            disconnect = false;
        }}>Disconnect</Button
      ><Button  onclick={() => (disconnect = false)}>Keep connected</Button>
    </div>
  </div></Dialog
>

<style>
  .connection-service, .service-name { min-inline-size: 0; }
  .service-name { flex: 1; }
  .service-chevron { display: flex; flex: none; transition: transform var(--motion) var(--ease); }
  .service-chevron.expanded { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .service-chevron { transition: none; } }
  .scan-status {
    display: grid;
    gap: 10px;
  }
  .scan-status .spread {
    gap: 12px;
    flex-wrap: wrap;
  }
</style>
