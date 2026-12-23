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
  import { initialManagedAccess, ratings, profileArtwork, type HomeAccessScope, type OwnProfile, type OwnProfileDraft, type Profile, type ProfileLibrary, type ProfileDraft, type HomeMemberProof, type ProfileManagerActions } from '#lib/auth/home-profile.js';
  import Avatar from '#lib/ui/components/Avatar.svelte';
  import AvatarPicker from '#lib/ui/components/AvatarPicker.svelte';
  import ProfilePortrait from '#lib/auth/ui/ProfilePortrait.svelte';
  import ProfilePin from './ProfilePin.svelte';
  import '#lib/settings/settings-surface.css';
  import { untrack } from 'svelte';

  // The drawer uses the composed page backdrop through the shared Settings glass.
  setArtworkSample(undefined);
  let { profiles, libraries, libraryRecovery, ownerId, actions, onclose, previewPassword, scope, admin = false,
    own = [], ownOnly = false, imageChoices = [] }: {
    profiles: Profile[]; libraries: ProfileLibrary[]; libraryRecovery?:string; ownerId: string; actions: ProfileManagerActions; onclose: () => void; previewPassword?: string; scope?: HomeAccessScope; admin?: boolean;
    /** This account's profile in someone else's home. There is at most one. */
    own?: OwnProfile[]; ownOnly?: boolean; imageChoices?: { id: string; provider: string; name: string }[];
  } = $props();
  let screen = $state<'list' | 'add' | 'editor' | 'artwork' | 'promote' | 'link' | 'link-pin' | 'link-confirm' | 'link-no-pin' | 'link-ready' | 'linked' | 'own' | 'profile-pin' | 'profile-confirm'>(untrack(() => ownOnly && own.length === 1 ? 'own' : 'list'));
  let ownDraft = $state<OwnProfileDraft | undefined>(untrack(() => ownOnly && own.length === 1 ? structuredClone($state.snapshot(own[0])) : undefined));
  let readingImage = $state(false);
  let leaving = $state(false);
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
  const ownOriginal = $derived(own.find(profile => profile.id === ownDraft?.id));
  // Both editors share the image and PIN screens.
  const editing = $derived(ownDraft ?? draft);
  const titles = $derived({
    list: ownOnly ? 'Your profiles' : 'Manage profiles', own: 'Your profile', 'link-no-pin': 'Skip the PIN?', 'link-ready': 'Link account', add: 'Add profile', editor: original?.name ?? 'Create profile',
    artwork: 'Choose image', promote: 'Promote to own account', link: 'Link a Coast account',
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

  function openOwn(profile: OwnProfile) {
    ownDraft = structuredClone($state.snapshot(profile));
    failure = ''; leaving = false;
    screen = 'own';
  }

  function returnToEditor() {
    screen = ownDraft ? 'own' : 'editor';
  }

  function back() {
    if (working) return;
    failure = '';
    switch (screen) {
      case 'list': onclose(); break;
      case 'add':
      case 'linked': draft = undefined; screen = 'list'; break;
      case 'own':
        if (ownOnly && own.length <= 1) { onclose(); break; }
        ownDraft = undefined; screen = 'list'; break;
      case 'editor': screen = original ? 'list' : 'add'; draft = undefined; break;
      case 'artwork': returnToEditor(); break;
      case 'promote': screen = 'editor'; break;
      case 'link-no-pin': screen = 'link-pin'; break;
      case 'link': signInError = ''; signInReady = false; screen = 'add'; break;
      case 'link-ready':
      case 'link-pin': member = undefined; memberPin = ''; screen = 'link'; break;
      case 'link-confirm': memberPin = ''; screen = 'link-pin'; break;
      case 'profile-pin':
      case 'profile-confirm': memberPin = ''; returnToEditor(); break;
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
      screen = member.locked ? 'link-ready' : 'link-pin';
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
    if (!editing || pin !== memberPin) return false;
    editing.locked = true;
    editing.pin = pin;
    memberPin = '';
    returnToEditor();
    return true;
  }

  /** Links without choosing a PIN here. An account that already has one keeps it. */
  function linkAccount() {
    void run(async () => {
      if (!member) return;
      await actions.linkMember(member);
      member = undefined;
      screen = 'list';
    });
  }

  function saveOwn(event: SubmitEvent) {
    event.preventDefault();
    const profile = ownDraft;
    const save = actions.saveOwn;
    if (!profile?.name.trim() || !save) return;
    if (profile.locked && !profile.pin && !ownOriginal?.locked) {
      screen = 'profile-pin';
      return;
    }
    void run(async () => {
      await save({ ...profile, name: profile.name.trim() });
      if (ownOnly && own.length <= 1) onclose();
      else { ownDraft = undefined; screen = 'list'; }
    });
  }

  function leaveHome() {
    const profile = ownDraft;
    const leave = actions.leave;
    if (!profile || !leave) return;
    if (!leaving) { leaving = true; return; }
    void run(async () => {
      await leave(profile.id);
      if (ownOnly && !own.length) onclose();
      else { ownDraft = undefined; screen = 'list'; }
    });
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

{#snippet identityFields(profile: Profile | OwnProfileDraft)}
  <AuthSurface>
    <InlineField label="Profile name" icon="user">
      <input name="name" placeholder="Profile name" maxlength="60" required bind:value={profile.name} />
    </InlineField>
  </AuthSurface>
  <AuthSurface>
    <button class="menu-row" type="button" onclick={() => screen = 'artwork'}>
      <Avatar name={profile.name || '?'} src={profile.artwork?.image} size={28} />
      <span class="menu-action-label menu-row-copy"><span>Profile image</span>{#if profile.artwork?.name}<small>{profile.artwork.name}</small>{/if}</span>
      <span class="menu-chevron"><Icon name="right" /></span>
    </button>
  </AuthSurface>
{/snippet}

{#snippet pinFields(profile: ProfileDraft | OwnProfileDraft, saved: boolean | undefined, managed: boolean)}
  <SettingsSwitch label="Require a PIN" icon="key" bind:checked={profile.locked} descriptionBelow
    description={managed || profile.locked ? undefined : saved ? 'Turning this off lets anyone on a device that remembers your password open your account.' : 'Off, so your Coast password opens this profile.'} />
  {#if !previewPassword && profile.locked && (saved || profile.pin)}
    <AuthSurface anchor><Button size="segment" onclick={() => screen = 'profile-pin'}>{managed && !ownDraft ? 'Reset PIN' : 'Change PIN'}</Button></AuthSurface>
  {/if}
  {#if !profile.locked && profile.remembered !== undefined}
    <SettingsSwitch label="Remember password" icon="userCheck" descriptionBelow
      bind:checked={() => profile.remembered ?? false, remembered => profile.remembered = remembered}
      description={profile.remembered ? 'Anyone on this device can open your account until it signs out.' : undefined} />
  {/if}
{/snippet}

<div class="settings-frame manager">
  <header class="settings-chrome">
    <AuthSurface anchor>
      <Button size="segment" icon="arrowLeft" label={screen === 'list' ? 'Close profiles' : 'Back'} onclick={back} />
    </AuthSurface>
    {#key screen}<h1 class="settings-page-title" tabindex="-1" use:focusTitle>{titles[screen]}</h1>{/key}
    {#if screen === 'editor'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!name || working || readingImage}>{original ? 'Save' : 'Add'}</Button></AuthSurface>
    {:else if screen === 'own'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!ownDraft?.name.trim() || working || readingImage}>Save</Button></AuthSurface>
    {:else if screen === 'link'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!signInReady || working}>Continue</Button></AuthSurface>
    {/if}
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
  <div class="settings-scroll" bind:this={scroll} role="region" aria-label={titles[screen]} tabindex="0" data-select-viewport>
    {#if failure}<p class="settings-field-help" role="alert">{failure}</p>{/if}
    {#if screen === 'list'}
      {#if !ownOnly}<AuthSurface>
        {#each profiles as profile (profile.id)}
          {#if profile.promotion === 'independent'}
            <div class="menu-row settings-identity-row independent"><AccountIdentity name={profile.name} avatar={profile.artwork?.image} detail="Independent account" /></div>
          {:else}
            <button class="menu-row settings-identity-row" type="button" onclick={() => openProfile(profile)}>
              <AccountIdentity name={profile.name} avatar={profile.artwork?.image}
                detail={profile.id === ownerId ? 'Account owner' : profile.linkedAccount ? profile.locked ? 'Linked Coast account' : 'Linked Coast account · No PIN' : profile.promotion === 'pending' ? 'Claim invite pending' : profile.unavailable ? 'Unavailable' : profile.locked ? 'PIN required' : undefined} />
              <span class="menu-chevron"><Icon name="right" /></span>
            </button>
          {/if}
        {/each}
      </AuthSurface>{/if}
      {#if !admin && !own.length && !ownOnly}<AuthSurface>
        <button class="menu-row" type="button" onclick={() => screen = 'add'}>
          <Icon name="plus" size={20} /><span class="menu-action-label">Add profile</span><span class="menu-chevron"><Icon name="right" /></span>
        </button>
      </AuthSurface>{/if}
      {#if own.length}
        {#if !ownOnly}<p class="settings-field-help">Your home</p>{/if}
        <AuthSurface>
          {#each own as profile (profile.id)}
            <button class="menu-row settings-identity-row" type="button" onclick={() => openOwn(profile)}>
              <AccountIdentity name={profile.home} detail={profile.name + (profile.locked ? ' · PIN required' : '')} />
              <span class="menu-chevron"><Icon name="right" /></span>
            </button>
          {/each}
        </AuthSurface>
      {:else if ownOnly}
        <p class="settings-field-help">Your Coast account isn’t linked to a home.</p>
      {/if}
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
        {:else}<p class="settings-field-help">Ask the member to sign in here. They can choose a PIN next.</p>{/if}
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
      {#if screen === 'link-pin'}
        <AuthSurface anchor><Button size="segment" onclick={() => screen = 'link-no-pin'}>Continue without a PIN</Button></AuthSurface>
      {/if}
    {:else if member && screen === 'link-no-pin'}
      <ProfilePortrait name={member.name} image={member.artwork?.image} caption={member.name} />
      <p class="settings-field-help centered">If a device remembers {member.name}’s password, anyone there can open the full account.</p>
      <AuthSurface>
        <button class="menu-row" type="button" disabled={working} onclick={() => screen = 'link-pin'}>
          <Icon name="key" size={16} /><span class="menu-action-label">Set a PIN</span><span class="menu-chevron"><Icon name="right" /></span>
        </button>
        <button class="menu-row menu-row-danger" type="button" disabled={working} onclick={linkAccount}>
          <Icon name="link" size={16} /><span class="menu-action-label">Link without a PIN</span>
        </button>
      </AuthSurface>
    {:else if member && screen === 'link-ready'}
      <ProfilePortrait name={member.name} image={member.artwork?.image} caption={member.name} />
      <AuthSurface>
        <div class="menu-row independent"><Icon name="key" size={16} /><span class="menu-action-label">PIN</span><span class="menu-row-note">Already set</span></div>
        <button class="menu-row" type="button" disabled={working} onclick={linkAccount}>
          <Icon name="link" size={16} /><span class="menu-action-label">Link account</span>
        </button>
      </AuthSurface>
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
      <ProfilePortrait name={linked.name} image={linked.artwork?.image} caption={'@' + linked.linkedAccount?.username} />
      <AuthSurface>
        <div class="menu-row independent"><Icon name="key" size={16} /><span class="menu-action-label">PIN</span><span class="menu-row-note">{linked.locked ? 'On' : 'Not set'}</span></div>
        <button class="menu-row menu-row-danger" type="button" disabled={working} onclick={() => void run(async () => { await actions.unlink(linked.id); draft = undefined; screen = 'list'; })}>
          <Icon name="close" size={16} /><span class="menu-action-label">Unlink account</span>
        </button>
      </AuthSurface>
    {:else if screen === 'artwork' && editing}
      <AvatarPicker bind:avatar={() => editing.artwork?.image ?? null, image => editing.artwork = profileArtwork(image)} bind:reading={readingImage}
        name={editing.name || 'New profile'} choices={ownDraft || draft?.id === ownerId ? imageChoices : []} scrollRoot={scroll} onselect={returnToEditor} />
    {:else if screen === 'own' && ownDraft}
      <form id={formId} onsubmit={saveOwn}>
        {@render identityFields(ownDraft)}
        {@render pinFields(ownDraft, ownOriginal?.locked, ownDraft.managed)}
        {#if !ownDraft.managed}
          {#if !ownDraft.locked && ownDraft.rememberedDevices && actions.forgetDevices}
            {@const forget = actions.forgetDevices}
            {@const profileId = ownDraft.id}
            <AuthSurface>
              <button class="menu-row" type="button" disabled={working} onclick={() => void run(async () => {
                await forget(profileId);
                if (ownDraft) { ownDraft.rememberedDevices = 0; if (ownDraft.remembered) ownDraft.remembered = false; }
              })}>
                <Icon name="close" size={16} />
                <span class="menu-row-copy"><span>Forget remembered password</span><small>{ownDraft.remembered === undefined
                  ? ownDraft.rememberedDevices === 1 ? 'On one device' : `On ${ownDraft.rememberedDevices} devices`
                  : ownDraft.rememberedDevices === 1 ? 'On one other device' : `On ${ownDraft.rememberedDevices} other devices`}</small></span>
              </button>
            </AuthSurface>
          {/if}
          {#if actions.leave}
            {#if leaving}<p class="settings-field-help" role="alert">You’ll be removed from {ownDraft.home}’s home. Your Coast account and activity stay as they are.</p>{/if}
            <AuthSurface>
              <button class="menu-row menu-row-danger" type="button" disabled={working} onclick={leaveHome}>
                <Icon name="logout" size={16} /><span class="menu-action-label">{leaving ? 'Confirm and leave' : 'Leave this home'}</span>
              </button>
            </AuthSurface>
          {/if}
        {/if}
      </form>
    {:else if draft}
      {#if screen === 'editor'}
        <form id={formId} onsubmit={save}>
          {@render identityFields(draft)}
          {#if !admin}{@render pinFields(draft, original?.locked, draft.id !== ownerId)}{/if}
          {#if draft.id !== ownerId}
            <GlassSeparator />
            <SettingsGroup label="Library access" icon="library" reveal={!original}
              description="Choose which libraries this profile can use from one Jellyfin server.">
              {#if grantableLibraries.length === 0}
                <p class="settings-field-help">No verified Jellyfin video libraries are available. {libraryRecovery ?? 'Ask an administrator to refresh the shared Jellyfin library, then reopen profiles.'}</p>
              {/if}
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
                <Button size="segment" icon="jellyfin" disabled={working || !original.libraries.length || original.libraries.some(id=>!grantableLibraries.some(library=>library.id===id))} onclick={() => void run(async () => {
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
  }
  .settings-scroll, form { display: grid; align-content: start; gap: var(--settings-group-gap); min-inline-size: 0; }
  .settings-scroll {
    padding-block: var(--auth-gap) var(--gutter);
    scroll-padding-block: var(--auth-gap) var(--gutter);
  }
  .member-pin { margin-block-start: var(--auth-action-gap); }
  .independent { cursor: default; }
  .menu-row-copy { flex: 1; }
  .centered { text-align: center; }
</style>
