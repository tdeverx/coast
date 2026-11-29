<script lang="ts">
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import { setArtworkSample } from '#lib/auth/ui/artwork-context.js';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import GlassSeparator from '#lib/auth/ui/GlassSeparator.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import ManagedHomeAccessFields from './ManagedHomeAccessFields.svelte';
  import { initialManagedAccess, ratings, type HomeAccessScope, type Profile, type ProfileArtwork, type ProfileLibrary, type ProfileDraft, type HomeMemberProof, type ProfileManagerActions } from '#lib/auth/home-profile.js';
  import ProfileArtworkPicker from './ProfileArtworkPicker.svelte';
  import ProfilePin from './ProfilePin.svelte';
  import '#lib/settings/settings-surface.css';

  // The drawer uses the composed page backdrop through the shared Settings glass.
  setArtworkSample(undefined);
  let { profiles, libraries, ownerId, actions, onclose, previewPassword, scope, admin = false }: {
    profiles: Profile[]; libraries: ProfileLibrary[]; ownerId: string; actions: ProfileManagerActions; onclose: () => void; previewPassword?: string; scope?: HomeAccessScope; admin?: boolean;
  } = $props();
  let screen = $state<'list' | 'add' | 'editor' | 'artwork' | 'promote' | 'link' | 'link-pin' | 'link-confirm' | 'linked' | 'profile-pin' | 'profile-confirm'>('list');
  let draft = $state<ProfileDraft>();
  let member = $state<HomeMemberProof>();
  let memberPin = $state('');
  let signInReady = $state(false);
  let signInError = $state('');
  let scroll = $state<HTMLDivElement>();
  let working = $state(false);
  let failure = $state('');
  let claim = $state('');
  let copied = $state(false);
  const grantableLibraries = $derived(libraries.filter(library => library.ownerHasAccess));
  const name = $derived(draft?.name.trim() ?? '');
  const original = $derived(profiles.find(profile => profile.id === draft?.id));
  const titles = $derived({
    list: 'Manage profiles', add: 'Add profile', editor: original?.name ?? 'Create profile',
    artwork: 'Choose artwork', promote: 'Promote to own account', link: 'Link a Coast account',
    'profile-pin': 'Set a profile PIN', 'profile-confirm': 'Confirm the PIN',
    'link-pin': 'Set a profile PIN', 'link-confirm': 'Confirm the PIN', linked: original?.name ?? 'Linked account',
  });
  const formId = $props.id();

  function openProfile(profile?: Profile) {
    draft = profile ? structuredClone($state.snapshot(profile))
      : { id: crypto.randomUUID(), name: '', locked: false, libraries: [], maximumRating: 'none', hideUnrated: false };
    if (!draft.linkedAccount && draft.id!==ownerId) draft.access ??= initialManagedAccess();
    failure = ''; claim = ''; copied = false;
    screen = profile?.linkedAccount ? 'linked' : 'editor';
  }

  function chooseArtwork(artwork?: ProfileArtwork) {
    if (draft) draft.artwork = artwork;
    screen = 'editor';
  }

  function back() {
    if (working) return;
    failure = '';
    switch (screen) {
      case 'list': onclose(); break;
      case 'add':
      case 'linked': draft = undefined; screen = 'list'; break;
      case 'editor': screen = original ? 'list' : 'add'; draft = undefined; break;
      case 'artwork':
      case 'promote': screen = 'editor'; break;
      case 'link': signInError = ''; signInReady = false; screen = 'add'; break;
      case 'link-pin': member = undefined; memberPin = ''; screen = 'link'; break;
      case 'link-confirm': memberPin = ''; screen = 'link-pin'; break;
      case 'profile-pin':
      case 'profile-confirm': memberPin = ''; screen = 'editor'; break;
    }
  }

  async function signInMember(event: SubmitEvent) {
    event.preventDefault();
    if (working || !(event.currentTarget instanceof HTMLFormElement)) return;
    const fields = new FormData(event.currentTarget);
    working = true;
    signInError = '';
    try {
      member = await actions.verifyMember(String(fields.get('username') ?? ''), String(fields.get('password') ?? ''));
      signInReady = false;
      screen = 'link-pin';
    } catch (error) {
      signInError = error instanceof Error ? error.message : 'Could not verify this account.';
    } finally {
      working = false;
    }
  }

  function setMemberPin(pin: string) {
    memberPin = pin;
    screen = screen === 'profile-pin' ? 'profile-confirm' : 'link-confirm';
    return true;
  }

  async function confirmMemberPin(pin: string) {
    if (!member || pin !== memberPin) return false;
    try {
      await actions.linkMember(member, pin);
      member = undefined;
      memberPin = '';
      screen = 'list';
      return true;
    } catch (error) {
      return error instanceof Error ? error.message : 'Could not link this account.';
    }
  }

  function confirmProfilePin(pin: string) {
    if (!draft || pin !== memberPin) return false;
    draft.locked = true;
    draft.pin = pin;
    memberPin = '';
    screen = 'editor';
    return true;
  }

  async function run(action: () => void | Promise<void>) {
    if (working) return;
    failure = '';
    working = true;
    try {
      await action();
    } catch (error) {
      failure = error instanceof Error ? error.message : 'Could not update this profile.';
    } finally {
      working = false;
    }
  }

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (!name || !draft) return;
    const profile = draft;
    if (!admin && !previewPassword && profile.locked && !profile.pin && !original?.locked) {
      screen = 'profile-pin';
      return;
    }
    void run(async () => {
      const message = await actions.save({ ...profile, name, libraries:[...profile.libraries] });
      draft = undefined;
      screen = 'list';
      if (message) failure = message;
    });
  }

  function changeLibrary(profile: Profile, library: ProfileLibrary, allowed: boolean) {
    if (!library.ownerHasAccess) return;
    profile.libraries = allowed ? [...new Set([...profile.libraries, library.id])] : profile.libraries.filter(id => id !== library.id);
  }

  function changePromotion() {
    const profile = original;
    if (!profile) return;
    void run(async () => {
      claim = await actions.promote(profile) || '';
      copied = false;
      if (previewPassword && profile.promotion === 'pending') { draft = undefined; screen = 'list'; }
    });
  }

  function focusTitle(node: HTMLElement) {
    node.focus({ preventScroll: true });
    scroll?.scrollTo({ top: 0 });
  }
</script>

<div class="settings-frame manager">
  <header>
    <AuthSurface anchor>
      <Button size="segment" icon="arrowLeft" label={screen === 'list' ? 'Close profiles' : 'Back'} onclick={back} />
    </AuthSurface>
    {#key screen}<h1 tabindex="-1" use:focusTitle>{titles[screen]}</h1>{/key}
    {#if screen === 'editor'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!name || working}>{original ? 'Save' : 'Add'}</Button></AuthSurface>
    {:else if screen === 'link'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!signInReady || working}>Continue</Button></AuthSurface>
    {/if}
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
  <div class="settings-scroll" bind:this={scroll} role="region" aria-label={titles[screen]} tabindex="0" data-select-viewport>
    {#if failure}<p class="settings-field-help" role="alert">{failure}</p>{/if}
    {#if screen === 'list'}
      <AuthSurface>
        {#each profiles as profile (profile.id)}
          {#if profile.promotion === 'independent'}
            <div class="menu-row independent"><AccountIdentity name={profile.name} avatar={profile.artwork?.image} detail="Independent account" /></div>
          {:else}
            <button class="menu-row" type="button" onclick={() => openProfile(profile)}>
              <AccountIdentity name={profile.name} avatar={profile.artwork?.image}
                detail={profile.id === ownerId ? 'Account owner' : profile.linkedAccount ? 'Linked Coast account' : profile.promotion === 'pending' ? 'Claim invite pending' : profile.unavailable ? 'Unavailable' : profile.locked ? 'PIN required' : undefined} />
              <span class="menu-chevron"><Icon name="right" /></span>
            </button>
          {/if}
        {/each}
      </AuthSurface>
      {#if !admin}<AuthSurface>
        <button class="menu-row" type="button" onclick={() => screen = 'add'}>
          <Icon name="plus" size={20} /><span class="menu-action-label">Add profile</span><span class="menu-chevron"><Icon name="right" /></span>
        </button>
      </AuthSurface>{/if}
    {:else if screen === 'add'}
      <AuthSurface>
        <button class="menu-row" type="button" onclick={() => openProfile()}>
          <Icon name="plus" size={20} />
          <span class="menu-row-copy"><span>Create a managed profile</span><small>Choose the libraries this profile can use.</small></span>
          <span class="menu-chevron"><Icon name="right" /></span>
        </button>
        <button class="menu-row" type="button" onclick={() => screen = 'link'}>
          <Icon name="link" size={20} />
          <span class="menu-row-copy"><span>Link a Coast account</span><small>Add a member who already has a Coast login.</small></span>
          <span class="menu-chevron"><Icon name="right" /></span>
        </button>
      </AuthSurface>
    {:else if screen === 'link'}
      <form id={formId} method="POST" onsubmit={signInMember}>
        <AuthSurface><AccountFields menuRows progressive signIn showDisplayName={false} bind:signInReady /></AuthSurface>
        {#if signInError}<p class="settings-field-help" role="alert">{signInError}</p>{/if}
        {#if previewPassword}<p class="settings-field-help">Preview sign-in uses <strong>riley</strong> or <strong>casey</strong> with <strong>{previewPassword}</strong>.</p>
        {:else}<p class="settings-field-help">Ask the member to sign in and choose their own PIN.</p>{/if}
      </form>
    {:else if member && (screen === 'link-pin' || screen === 'link-confirm')}
      <AuthSurface>
        <div class="menu-row independent"><AccountIdentity name={member.name} avatar={member.artwork?.image} detail="Coast account" /></div>
      </AuthSurface>
      {#key screen}
        <div class="member-pin">
          {#if screen === 'link-pin'}
            <ProfilePin label="New profile PIN" hint="Choose the four digits you’ll use to open your profile." oncomplete={setMemberPin} />
          {:else}
            <ProfilePin label="Confirm profile PIN" hint="Enter the same four digits again to link your account."
              error="Those PINs don’t match. Try again." oncomplete={confirmMemberPin} />
          {/if}
        </div>
      {/key}
    {:else if screen === 'profile-pin' || screen === 'profile-confirm'}
      {#key screen}
        <div class="member-pin">
          {#if screen === 'profile-pin'}
            <ProfilePin label="New profile PIN" hint="Choose four digits to unlock this profile." oncomplete={setMemberPin} />
          {:else}
            <ProfilePin label="Confirm profile PIN" error="Those PINs don’t match. Try again." oncomplete={confirmProfilePin} />
          {/if}
        </div>
      {/key}
    {:else if screen === 'linked' && draft?.linkedAccount}
      {@const linked = draft}
      <AuthSurface>
        <div class="menu-row independent"><AccountIdentity name={linked.name} avatar={linked.artwork?.image} detail={'@' + linked.linkedAccount?.username} /></div>
      </AuthSurface>
      <p class="settings-field-help">This member uses their own library access and activity. A PIN is required to open their profile in this home.</p>
      <AuthSurface anchor>
        <Button size="segment" danger disabled={working} onclick={() => void run(async () => { await actions.unlink(linked.id); draft = undefined; screen = 'list'; })}>Unlink account</Button>
      </AuthSurface>
    {:else if draft}
      {#if screen === 'editor'}
        <form id={formId} onsubmit={save}>
          <AuthSurface>
            <InlineField label="Profile name" icon="user">
              <input name="name" placeholder="Profile name" maxlength="32" required bind:value={draft.name} />
            </InlineField>
          </AuthSurface>
          <AuthSurface>
            <button class="menu-row" type="button" onclick={() => screen = 'artwork'}>
              <AccountIdentity name="Profile artwork" avatar={draft.artwork?.image} detail={draft.artwork?.name} />
              <span class="menu-chevron"><Icon name="right" /></span>
            </button>
          </AuthSurface>
          {#if !admin}<SettingsSwitch label="Require a PIN" icon="key" bind:checked={draft.locked} descriptionBelow description="Ask for a PIN before opening this profile." />
          {#if !previewPassword && draft.locked && original?.locked}
            <AuthSurface anchor><Button size="segment" onclick={() => screen = 'profile-pin'}>Change PIN</Button></AuthSurface>
          {/if}
          {/if}
          {#if draft.id !== ownerId}
            <GlassSeparator />
            <SettingsGroup label="Library access" icon="library" reveal={!original}
              description="Choose which libraries this profile can use from one Jellyfin server.">
              {#if grantableLibraries.length === 0}<p class="settings-field-help">No verified Jellyfin video libraries are available.</p>{/if}
              {#each grantableLibraries as library (library.id)}
                <SettingsSwitch label={library.name} icon="library" descriptionBelow checked={draft.libraries.includes(library.id)}
                  disabled={!draft.libraries.includes(library.id) && draft.libraries.length > 0 &&
                    draft.libraries[0].split(':')[0] !== library.id.split(':')[0]}
                  onchange={allowed => draft && changeLibrary(draft, library, allowed)} />
              {/each}
            </SettingsGroup>
            <SettingsGroup label="Parental controls" icon="shield">
              <SettingsChoice label="Maximum age rating" icon="shield" options={ratings} bind:value={draft.maximumRating} />
              <SettingsSwitch label="Hide unrated titles" icon="film" bind:checked={draft.hideUnrated} descriptionBelow
                description="Hide titles with no age rating in this profile." />
            </SettingsGroup>
            {#if draft.access}<ManagedHomeAccessFields bind:access={draft.access} {scope} {admin} />{/if}
            {#if original && actions.syncJellyfin}
              {@const sync = actions.syncJellyfin}
              {@const profileId = original.id}
              <AuthSurface anchor>
                <Button size="segment" icon="jellyfin" disabled={working} onclick={() => void run(async () => {
                  await sync(profileId);
                  draft = undefined;
                  screen = 'list';
                })}>{original.jellyfinStatus === 'complete' ? 'Sync Jellyfin access' : original.jellyfinStatus === 'applying' ? 'Reapply Jellyfin access' : 'Set up Jellyfin account'}</Button>
              </AuthSurface>
              <p class="settings-field-help">Set up the profile’s account after saving its libraries.</p>
            {/if}
            {#if original && actions.revokeSessions}
              {@const revoke = actions.revokeSessions}
              {@const profileId = original.id}
              <AuthSurface anchor><Button size="segment" disabled={working} onclick={() => void run(async () => {
                await revoke(profileId);
                draft = undefined;
                screen = 'list';
              })}>Revoke Coast sessions</Button></AuthSurface>
            {/if}
            {#if original && !admin}
              <AuthSurface>
                <button class="menu-row" type="button" onclick={() => screen = 'promote'}>
                  <Icon name="userCheck" size={20} />
                  <span class="menu-row-copy"><span>Promote to own account</span>{#if original.promotion === 'pending'}<small>Claim invite pending</small>{/if}</span>
                  <span class="menu-chevron"><Icon name="right" /></span>
                </button>
              </AuthSurface>
            {/if}
          {/if}
        </form>
      {:else if screen === 'artwork'}
        <ProfileArtworkPicker current={draft.artwork} scrollRoot={scroll} onselect={chooseArtwork} />
      {:else if original}
        <AuthSurface>
          <div class="menu-row independent">
            <AccountIdentity name={original.name} avatar={original.artwork?.image} detail={original.promotion === 'pending' ? 'Claim invite pending' : undefined} />
          </div>
        </AuthSurface>
        <p class="settings-field-help">{original.name} keeps their history, ratings, lists, and progress. They’ll set up their own sign-in. Their household library access ends when they claim the account.</p>
        <AuthSurface anchor>
          <Button size="segment" disabled={working} onclick={changePromotion}>{previewPassword && original.promotion === 'pending'
            ? 'Preview acceptance' : previewPassword ? 'Create preview invite' : 'Create claim link'}</Button>
        </AuthSurface>
        {#if original.promotion === 'pending' && actions.cancelPromotion}
          {@const cancelPromotion=actions.cancelPromotion}
          <AuthSurface anchor><Button size="segment" disabled={working} onclick={() => void run(async () => {
            await cancelPromotion(original.id);
            claim = '';
          })}>Cancel claim link</Button></AuthSurface>
        {/if}
        {#if claim}
          <AuthSurface><InlineField label="Profile claim link" icon="link"><input readonly value={claim} /></InlineField></AuthSurface>
          <AuthSurface anchor><Button size="segment" onclick={() => void run(async () => { await navigator.clipboard.writeText(claim); copied = true; })}>{copied ? 'Copied' : 'Copy link'}</Button></AuthSurface>
        {/if}
      {/if}
    {/if}
  </div>
</div>

<style>
  .manager {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: min(100%, var(--auth-width));
    block-size: 100%;
    min-block-size: 0;
    padding-block-start: max(var(--profile-gutter, var(--auth-gap)), env(safe-area-inset-top));
  }
  header { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--auth-gap); align-items: center; z-index: 1; }
  h1 { margin: 0; font-size: var(--text-xl); line-height: var(--leading-tight); text-align: start; overflow-wrap: anywhere; }
  h1:focus { outline: none; }
  .settings-scroll, form { display: grid; align-content: start; gap: var(--auth-gap); min-inline-size: 0; }
  .settings-scroll {
    min-block-size: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding-block: var(--auth-gap) var(--gutter);
    scroll-padding-block: var(--auth-gap) var(--gutter);
  }
  .settings-scroll:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .member-pin { margin-block-start: var(--auth-action-gap); }
  .independent { cursor: default; }
  .menu-row-copy { flex: 1; }
</style>
