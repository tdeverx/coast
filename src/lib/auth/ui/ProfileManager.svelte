<script lang="ts">
  import { randomId } from '#lib/random-id.js';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import { setArtworkSample } from '#lib/auth/ui/artwork-context.js';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import SettingsChoice from '#lib/settings/SettingsChoice.svelte';
  import GlassSeparator from '#lib/auth/ui/GlassSeparator.svelte';
  import SettingsField from '#lib/settings/SettingsField.svelte';
  import SettingsGroup from '#lib/settings/SettingsGroup.svelte';
  import SettingsSwitch from '#lib/settings/SettingsSwitch.svelte';
  import ManagedHomeAccessFields from './ManagedHomeAccessFields.svelte';
  import { initialManagedAccess, ratings, profileArtwork, type HomeAccessScope, type OwnProfile, type OwnProfileDraft, type Profile, type ProfileLibrary, type ProfileDraft, type HomeMemberProof, type ProfileManagerActions } from '#lib/auth/home-profile.js';
  import AvatarPicker from '#lib/ui/components/AvatarPicker.svelte';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import '#lib/settings/settings-surface.css';
  import { untrack } from 'svelte';

  type PinChoice = { locked: boolean; pin?: string };

  // The drawer uses the composed page backdrop through the shared Settings glass.
  setArtworkSample(undefined);
  let { profiles, libraries, libraryRecovery, ownerId, actions, onclose, previewPassword, scope, admin = false,
    own = [], ownOnly = false, imageChoices = [] }: {
    profiles: Profile[]; libraries: ProfileLibrary[]; libraryRecovery?:string; ownerId: string; actions: ProfileManagerActions; onclose: () => void; previewPassword?: string; scope?: HomeAccessScope; admin?: boolean;
    /** This account's profile in someone else's home. There is at most one. */
    own?: OwnProfile[]; ownOnly?: boolean; imageChoices?: { id: string; provider: string; name: string }[];
  } = $props();
  let screen = $state<'list' | 'add' | 'editor' | 'artwork' | 'promote' | 'link' | 'link-setup' | 'linked' | 'own'>(untrack(() => ownOnly && own.length === 1 ? 'own' : 'list'));
  let ownDraft = $state<OwnProfileDraft | undefined>(untrack(() => ownOnly && own.length === 1 ? structuredClone($state.snapshot(own[0])) : undefined));
  let readingImage = $state(false);
  let leaving = $state(false);
  let draft = $state<ProfileDraft>();
  let member = $state<HomeMemberProof>();
  let memberPin = $state<PinChoice>({ locked: true });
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
  /** Whose profile these steps are about, shown as it is in the picker. */
  const subject = $derived(editing ? { name: pickerName(editing) || 'New profile', image: editing.artwork?.image }
    : member ? { name: member.name, image: member.artwork?.image } : undefined);
  const chooseImage = $derived((screen === 'own' || screen === 'editor') && !working ? () => { screen = 'artwork'; } : undefined);
  const titles = $derived({
    list: ownOnly ? 'Your profiles' : 'Manage profiles', own: 'Your profile', 'link-setup': 'Link account', add: 'Add profile', editor: original ? 'Edit profile' : 'Create profile',
    artwork: 'Choose image', promote: 'Promote to own account', link: 'Link a Coast account',
    linked: 'Linked account',
  });
  const formId = $props.id();

  function openProfile(profile?: Profile) {
    draft = profile ? structuredClone($state.snapshot(profile))
      : { id: randomId(), name: '', locked: false, libraries: [], maximumRating: 'none', hideUnrated: false };
    if (!draft.linkedAccount && draft.id!==ownerId) draft.access ??= initialManagedAccess();
    failure = ''; claim = ''; copied = false;
    screen = profile?.linkedAccount ? 'linked' : 'editor';
  }

  function openOwn(profile: OwnProfile) {
    ownDraft = structuredClone($state.snapshot(profile));
    failure = ''; leaving = false;
    screen = 'own';
  }

  /** The name the picker will show once this draft is saved. */
  function pickerName({name, account}: Profile | OwnProfileDraft) {
    return account ? account.nickname.trim() || account.displayName.trim() || account.username : name.trim();
  }

  /** Asking for a PIN needs four digits here, or one that is already saved. */
  const pinReady = (profile: PinChoice, saved?: boolean) => !profile.locked || (profile.pin ? profile.pin.length === 4 : !!saved);
  const editReady = $derived(admin || !!previewPassword || !editing || pinReady(editing,(ownDraft ? ownOriginal : original)?.locked));
  const linkReady = $derived(!!member && (member.locked || pinReady(memberPin)));
  const chosenPin = (profile: PinChoice) => profile.locked && profile.pin ? profile.pin : undefined;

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
      case 'link': signInError = ''; signInReady = false; screen = 'add'; break;
      case 'link-setup': member = undefined; screen = 'link'; break;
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
      memberPin = { locked: true };
      screen = 'link-setup';
    } catch (error) {
      signInError = error instanceof Error ? error.message : 'Could not verify this account.';
    } finally {
      working = false;
    }
  }

  function linkAccount(event: SubmitEvent) {
    event.preventDefault();
    if (!member || !linkReady) return;
    const linked = member, pin = linked.locked ? undefined : chosenPin(memberPin);
    void run(async () => {
      await actions.linkMember(linked, pin);
      member = undefined;
      screen = 'list';
    });
  }

  function saveOwn(event: SubmitEvent) {
    event.preventDefault();
    const profile = ownDraft;
    const save = actions.saveOwn;
    if (!profile?.name.trim() || !editReady || !save) return;
    void run(async () => {
      await save({ ...profile, name: profile.name.trim(), pin: chosenPin(profile) });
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
    if (!name || !draft || !editReady) return;
    const profile = draft;
    void run(async () => {
      const message = await actions.save({ ...profile, name, pin: chosenPin(profile), libraries:[...profile.libraries] });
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
  {#if profile.account}
    <SettingsField label="Display name" icon="user">
      <input name="displayName" placeholder={profile.account.username} maxlength="60" autocomplete="off" bind:value={profile.account.displayName} />
    </SettingsField>
    <SettingsField label="Nickname" icon="smile" hint="Your nickname only shows when switching profiles.">
      {#snippet children(help)}
        <input name="nickname" placeholder="Optional" maxlength="60" autocomplete="off" aria-describedby={help} bind:value={() => profile.account?.nickname ?? '', value => { if (profile.account) profile.account.nickname = value; }} />
      {/snippet}
    </SettingsField>
  {:else}
    <SettingsField label="Name" icon="user">
      <input name="name" placeholder="Required" maxlength="60" required bind:value={profile.name} />
    </SettingsField>
  {/if}
{/snippet}

{#snippet pinFields(profile: PinChoice, saved: boolean | undefined, warning?: string)}
  <SettingsSwitch label="Require a PIN" icon="shield" bind:checked={profile.locked} descriptionBelow description={profile.locked ? undefined : warning} />
  {#if profile.locked && (!previewPassword || screen === 'link-setup')}
    <SettingsField label="PIN" icon="key">
      <input class="pin-input" name="pin" inputmode="numeric" autocomplete="off" maxlength="4" title="Four digits"
        placeholder={saved ? '••••' : '4 digits'} bind:value={() => profile.pin ?? '', value => profile.pin = value.replace(/\D/g, '').slice(0, 4)} />
    </SettingsField>
  {/if}
{/snippet}

<div class="settings-frame manager">
  <header class="settings-chrome">
    <AuthSurface anchor>
      <Button size="segment" icon="arrowLeft" label={screen === 'list' ? 'Close profiles' : 'Back'} onclick={back} />
    </AuthSurface>
    {#key screen}<h1 class="settings-page-title" tabindex="-1" use:focusTitle>{titles[screen]}</h1>{/key}
    {#if screen === 'editor'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!name || !editReady || working || readingImage}>{original ? 'Save' : 'Add'}</Button></AuthSurface>
    {:else if screen === 'own'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!ownDraft?.name.trim() || !editReady || working || readingImage}>Save</Button></AuthSurface>
    {:else if screen === 'link-setup'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!linkReady || working}>Link</Button></AuthSurface>
    {:else if screen === 'link'}
      <AuthSurface anchor><Button size="segment" type="submit" form={formId} disabled={!signInReady || working}>Continue</Button></AuthSurface>
    {/if}
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
  <div class="settings-scroll" bind:this={scroll} role="region" aria-label={titles[screen]} tabindex="0" data-select-viewport>
    {#if failure}<p class="settings-field-help" role="alert">{failure}</p>{/if}
    {#if subject && screen !== 'artwork'}
      <!-- One header for every step, so it stays in place as the steps change. -->
      <div class="settings-portrait">
        <MediaCard item={{ id: 'portrait', kind: 'person', title: subject.name, poster: subject.image, href: null }} shape="circle"
          personalise={false} metric="none" showCaption={false} showArtworkMenu={false} showPrimaryAction={!!chooseImage}
          onopen={chooseImage} onprimaryaction={chooseImage} primaryActionLabel="Choose profile image" primaryActionIcon={chooseImage && 'image'} />
        <span class="settings-portrait-name">{subject.name}</span>
      </div>
    {/if}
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
    {:else if member && screen === 'link-setup'}
      <form id={formId} onsubmit={linkAccount}>
        {#if member.locked}
          <AuthSurface>
            <div class="menu-row independent"><Icon name="key" size={16} /><span class="menu-action-label">PIN</span><span class="menu-row-note">Already set</span></div>
          </AuthSurface>
        {:else}
          {@render pinFields(memberPin, false, `Without a PIN, anyone using this home can open ${member.name}’s full account.`)}
        {/if}
      </form>
    {:else if screen === 'linked' && draft?.linkedAccount}
      {@const linked = draft}
      <AuthSurface>
        <div class="menu-row independent"><Icon name="key" size={16} /><span class="menu-action-label">PIN</span><span class="menu-row-note">{linked.locked ? 'On' : 'Not set'}</span></div>
        <button class="menu-row menu-row-danger" type="button" disabled={working} onclick={() => void run(async () => { await actions.unlink(linked.id); draft = undefined; screen = 'list'; })}>
          <Icon name="close" size={16} /><span class="menu-action-label">Unlink account</span>
        </button>
      </AuthSurface>
    {:else if screen === 'artwork' && editing}
      <AvatarPicker bind:avatar={() => editing.artwork?.image ?? null, image => editing.artwork = profileArtwork(image)} bind:reading={readingImage}
        name={pickerName(editing) || 'New profile'} choices={ownDraft || draft?.id === ownerId ? imageChoices : []} scrollRoot={scroll} onselect={returnToEditor} />
    {:else if screen === 'own' && ownDraft}
      <form id={formId} onsubmit={saveOwn}>
        {@render identityFields(ownDraft)}
        {@render pinFields(ownDraft, ownOriginal?.locked, ownDraft.managed ? undefined : 'Without a PIN, anyone using this home can open your full account.')}
        {#if !ownDraft.managed}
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
          {#if !admin}{@render pinFields(draft, original?.locked, draft.id === ownerId ? 'Off, so your Coast password opens this profile.' : undefined)}{/if}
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
  .independent { cursor: default; }
  /* Empty values read as notes, like the other optional rows. */
  .manager :global(.settings-field label.menu-row > input::placeholder) { opacity: var(--control-disabled-opacity); }
  /* Hidden without type="password", so password managers don't fill or save it. */
  .pin-input:not(:placeholder-shown) { -webkit-text-security: disc; }
  @media (hover: hover) {
    .manager :global(label.menu-row:hover > .pin-input) { -webkit-text-security: none; }
  }
  /* Touch screens can't hover, so show the digits while typing. */
  @media (hover: none) {
    .pin-input:focus:not(:placeholder-shown) { -webkit-text-security: none; }
  }
  .menu-row-copy { flex: 1; }
</style>
