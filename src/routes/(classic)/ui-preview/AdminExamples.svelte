<script lang="ts">
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import OperationProgress from '#lib/ui/components/OperationProgress.svelte';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import AccountAccess from '#lib/auth/ui/AccountAccess.svelte';
  import SecondStep from '#lib/auth/ui/SecondStep.svelte';
  import ProfileManager from '#lib/auth/ui/ProfileManager.svelte';
  import { initialProfiles, libraries, ownerId, previewMembers, previewMemberPassword } from './login/profile-fixtures';
  import type { Profile, ProfileManagerActions } from '#lib/auth/home-profile.js';
  import LoginBackdrop from '#lib/auth/ui/LoginBackdrop.svelte';
  import InviteSecret from '#lib/auth/ui/InviteSecret.svelte';
  import Brand from '#lib/ui/components/Brand.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import Field from '#lib/ui/components/Field.svelte';
  import Toast from '#lib/ui/components/Toast.svelte';
  import { defaultBackupPolicy } from '#lib/backups/model.js';
  import type { BenchmarkRun } from '#lib/benchmarks/model.js';

  let { name, scenario }: { name: string; scenario: string } = $props();
  let enabled = $state(true), partyEnabled = $state(true), dirty = $state(false), saved = $state(''), revealed = $state(true);
  let homeProfiles = $state<Profile[]>([]);
  const busy = $derived(scenario === 'busy' || scenario === 'saving');
  const failure = $derived(scenario === 'error');
  $effect(() => {
    name; scenario;
    enabled = true; partyEnabled = true; dirty = false; saved = ''; revealed = scenario !== 'hidden';
    if (name === 'home-profiles') homeProfiles = scenario === 'empty' ? initialProfiles().slice(0,1) : initialProfiles();
  });
  function saveHomeProfile(profile: Profile) {
    homeProfiles = homeProfiles.some(item => item.id === profile.id)
      ? homeProfiles.map(item => item.id === profile.id ? profile : item)
      : [...homeProfiles, profile];
  }
  const homeActions: ProfileManagerActions = {
    save:saveHomeProfile,
    verifyMember(username,password) {
      const account = previewMembers.find(member => member.username === username);
      if (!account || password !== previewMemberPassword) throw new Error('Use a preview account.');
      return {...account,proof:account.username};
    },
    linkMember(member, pin) {
      saveHomeProfile({id:member.username,name:member.name,artwork:member.artwork,locked:!!pin,libraries:[],
        maximumRating:'none',hideUnrated:false,linkedAccount:{username:member.username}});
    },
    unlink(id) { homeProfiles = homeProfiles.filter(profile => profile.id !== id); },
    promote(profile) { saveHomeProfile({...profile,promotion:profile.promotion === 'pending' ? 'independent' : 'pending'}); },
  };
  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || failure) return;
    dirty = false;
    saved = 'Preview saved. No account or installation settings were changed.';
  }
  const benchmarkHistory = $derived.by(() => {
    const run: BenchmarkRun = {
      id: '00000000-0000-4000-8000-000000000081', actionId: null, userId: null,
      state: scenario === 'running' ? 'running' : scenario === 'error' ? 'failed' : 'completed',
      workloadVersion: 'coast-local-v2', createdAt: '2026-10-16T10:00:00Z',
      startedAt: '2026-10-16T10:00:01Z', finishedAt: scenario === 'running' ? null : '2026-10-16T10:00:02Z',
      context: {
        build: 'Preview build', runtime: 'Bun preview', platform: 'darwin', arch: 'arm64', osRelease: 'Preview',
        cpuModel: 'Preview processor', cpuCount: 8, hostMemoryBytes: 16 * 1024 ** 3,
        memoryLimit: null, cpuLimit: null, database: 'PostgreSQL preview', databaseSettings: {},
        backgroundJobs: 0, dataset: { works: 1200, users: 12 }, datasetFingerprint: 'preview', environmentFingerprint: 'preview',
      },
      measurements: scenario === 'running' || scenario === 'error' ? null : {
        wallMs: 835, cpuUserMs: 52, cpuSystemMs: 8,
        memoryBefore: { rss: 120 * 1024 ** 2, heapUsed: 24 * 1024 ** 2, external: 2 * 1024 ** 2 },
        memoryAfter: { rss: 122 * 1024 ** 2, heapUsed: 25 * 1024 ** 2, external: 2 * 1024 ** 2 },
        peakObservedRss: 124 * 1024 ** 2, peakObservedHeap: 26 * 1024 ** 2,
        probes: { 'Database round trip': { samplesMs: [0.4, 0.5, 0.6, 0.4, 0.5], medianMs: 0.5, p95Ms: 0.6, rows: 1 },
          'Collection page': { samplesMs: [2, 2.5, 3, 2.5, 2.6], medianMs: 2.5, p95Ms: 3, rows: 60 } },
        datasetChanged: false, backgroundActivity: false,
      },
      comparisonKey: 'preview', errors: scenario === 'error' ? ['Benchmark interrupted. Run a new benchmark.'] : [],
    };
    return { runs: scenario === 'empty' ? [] : [run], total: scenario === 'empty' ? 0 : 1, page: 1, pages: 1, activeId: scenario === 'running' ? run.id : null };
  });
</script>

{#if name === 'auth'}
  {#if scenario === 'password'}
    <div class="panel stack form-width"><h3>Change password</h3><p class="small">Use at least 8 characters with uppercase, lowercase and a special character. Changing your password signs you out on every device and revokes your API tokens.</p><form class="stack" onsubmit={submit}><Field label="Current password"><input type="password" autocomplete="current-password" required /></Field><Field label="New password"><input type="password" autocomplete="new-password" minlength="8" required /></Field><Button type="submit">Update password</Button>{#if saved}<p class="small quiet" role="status">{saved}</p>{/if}</form></div>
  {:else if scenario !== 'setup'}
    <div class="account-preview"><LoginBackdrop artwork={['/coast-mark.png']}>
      <div class="auth-page access-shell"><div class="auth-card">{#if scenario==='second-step'}<SecondStep token="preview" ways={['app','recovery']} />{:else}<AccountAccess registering={['register','invite','verified-invite'].includes(scenario)} gated={scenario.endsWith('invite')}
        verified={scenario==='verified-invite'?{code:'COASTPREVIEW',inviter:'Alex',inviterProfile:null,inviterAvatar:null,server:'Home',preset:'Member',account:'coast',membershipDays:null,libraryOnly:false,email:null}:undefined} error={failure?'The username or password could not be verified.':undefined} />{/if}</div></div>
    </LoginBackdrop></div>
  {:else}
  <div class="auth-page"><div class="auth-card">
    <div class="row brand"><Brand /></div>
    <h1>A home for your stories.</h1>
    <p>Create your administrator account to start tracking what you love. Your data stays with you.</p>
    <form class="stack" onsubmit={submit}><AccountFields />
        <Field label="Email" hint="Optional"><input type="email" autocomplete="email" /></Field>
      <Button type="submit">Continue</Button>
      {#if saved}<p class="small quiet" role="status">{saved}</p>{/if}
    </form>
    <div class="auth-footer">Self-hosted. No telemetry. Yours to keep.</div>
  </div></div>
  {/if}
{:else if name === 'home-profiles'}
  {#key scenario}
    <ProfileManager profiles={homeProfiles} {ownerId} {libraries} actions={homeActions} previewPassword={previewMemberPassword} onclose={() => {}} />
  {/key}
{:else if name === 'settings'}
  <form class="stack form-width" onsubmit={submit}>
    <SettingsGroup label="Display" icon="layers" disabled={busy} reveal>
      <SettingsSwitch label="Liquid glass" descriptionBelow description="Use glass effects where supported."
        bind:checked={enabled} onchange={()=>dirty=true} />
      <SettingsSwitch label="Parties" descriptionBelow disabled={scenario==='unavailable'}
        description={scenario==='unavailable'?'Requires Social.':'Invite friends and keep playback in sync.'}
        bind:checked={partyEnabled} onchange={()=>dirty=true} />
    </SettingsGroup>
    <div class="save-controls">
      {#if failure}<Toast kind="error" text={'Your changes have not been saved.'} />{/if}
      <div class="row"><Button type="submit" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save preferences'}</Button><Button emphasis="subtle" disabled={busy || !dirty} onclick={() => { enabled = true; partyEnabled = true; dirty = false; saved = ''; }}>Discard changes</Button></div>
      <p class="small" role="status" aria-live="polite">{busy ? 'Saving your changes…' : dirty ? 'Unsaved changes' : saved || 'Up to date'}</p>
    </div>
  </form>
{:else if name === 'operational-progress'}
  <div class="scan-status" role="status" aria-live="polite">
    <div class="spread small"><strong>{scenario === 'complete' ? 'Activity sync complete' : scenario === 'waiting' ? 'Sync waiting to retry' : failure ? 'Activity sync failed' : scenario === 'empty' ? 'No items to import' : 'Syncing activity'}</strong><span>{scenario === 'unknown' ? '12 items processed' : scenario === 'empty' ? '0 / 0' : scenario === 'complete' ? '40 / 40' : '12 / 40 · 30%'}</span></div>
    {#if scenario !== 'complete' && scenario !== 'empty' && !failure}<OperationProgress label="Activity sync progress" processed={12} total={scenario==='unknown'?null:40} />{/if}
    {#if failure}<Toast kind="error" text={'Reconnect this account to resume activity sync.'} />{/if}
  </div>
{:else if name === 'diagnostics'}
  {#if scenario === 'empty'}<EmptyState title="No diagnostics to review." description="Application and playback errors will appear here when they need your attention." icon="shield" />{:else}
    <div class="stack"><details class="panel"><summary>Audit activity</summary><div class="stack"><p>Diagnostic logging changed from info to debug · 16/10/2026, 10:00</p></div></details><details class="panel"><summary><strong>provider_request</strong> · A connected service is temporarily unavailable.<small class="diagnostic-date">16/10/2026, 10:01</small></summary><pre>{JSON.stringify({ level: 'warn', correlationId: 'preview-only', provider: 'Preview service', retryable: true }, null, 2)}</pre></details></div>
  {/if}
{:else if name === 'secret-output'}
  <div class="panel stack form-width">
    {#if scenario === 'invite'}<InviteSecret codes={['COAST-PREVIEW']}/>
    {:else if revealed}<p role="status">Copy this token now. It will not be shown again.</p><Field label="API token"><input readonly autocomplete="off" spellcheck={false} value="coast_preview_only_not_a_real_token"  onfocus={event => event.currentTarget.select()} /></Field><Button emphasis="subtle" onclick={() => revealed = false}>Hide</Button>{:else}<p class="small">The one-time value is hidden.</p>{/if}
  </div>
{:else if name === 'backups'}
  {#await import('#lib/backups/BackupSettings.svelte') then { default: BackupSettings }}
    {#key scenario}
      <BackupSettings initial={{
        available: scenario !== 'unavailable',
        policy: { ...defaultBackupPolicy, enabled: true, timeZone: 'Europe/London' },
        state: scenario === 'running' ? 'running' : scenario === 'failed' ? 'failed' : 'completed',
        attemptedAt: '2026-11-03T03:30:00Z',
        error: scenario === 'failed' ? 'Backup failed. Check the backups folder permissions.' : null,
        latest: { name: 'coast-app-example', completedAt: '2026-11-02T03:30:20Z', bytes: 346030080 },
      }} />
    {/key}
  {/await}
{:else if name === 'benchmark'}
  {#await import('#lib/benchmarks/BenchmarkSettings.svelte')}
    <p class="small quiet" role="status">{'Loading benchmark example…'}</p>
  {:then module}<module.default history={benchmarkHistory} />{:catch}<Toast kind="error" text={'The benchmark example could not load.'} />{/await}
{:else}<EmptyState title="No example available" description="Choose a registered example from the UI reference." />{/if}

<style>
  .account-preview {position:relative; contain:layout paint; width:100%;}
  .save-controls { display:grid; gap:12px; }
  .scan-status { display:grid; gap:10px; }
  .scan-status .spread { gap:12px; flex-wrap:wrap; }
  @keyframes scan-pending { to { background-position:-200% 0; } }
  .diagnostic-date { display:block; margin-block-start:var(--row-text-gap); }
  pre { font-size:var(--text-sm); white-space:pre-wrap; overflow-wrap:anywhere; background:color-mix(in srgb,var(--canvas) calc(68 / 255 * 100%),transparent); padding:16px; border-radius:8px; margin-top:20px; }
  summary { font-size:var(--text-sm); color:var(--muted); }
</style>
