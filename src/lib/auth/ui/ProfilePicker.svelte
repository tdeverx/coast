<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { cubicOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import { tick, untrack } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import SettingsSidebar from '#lib/settings/SettingsSidebar.svelte';
  import ProfileManager from './ProfileManager.svelte';
  import ProfilePin from './ProfilePin.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import type { HomeAccessScope, Profile, ProfileLibrary, ProfileManagerActions } from '#lib/auth/home-profile.js';

  let { profiles, libraries, ownerId, actions, onreturn, returnUrl, pickerUrl, openManager = false,
    previewPin, previewPassword, onchoose, onmanage, onopenmanager, scope, background = $bindable() }: {
    profiles: Profile[]; libraries?: ProfileLibrary[]; ownerId: string; actions?: ProfileManagerActions;
    onreturn?: () => void; returnUrl?: string; pickerUrl: string; openManager?: boolean;
    previewPin?: string; previewPassword?: string;
    onchoose: (id: string, pin?: string, password?: string, manage?: boolean) => boolean | string | Promise<boolean | string>;
    onmanage?: () => void;
    onopenmanager?: () => void;
    scope?: HomeAccessScope;
    background?: string;
  } = $props();
  let hovered = $state<Profile>();
  let focused = $state<Profile>();
  let unlocked = $state<string>();
  let verifyingOwner = $state(false);
  let usingPassword = $state(false);
  let managing = $state(untrack(() => openManager));
  let grid = $state<HTMLUListElement>();
  let pending = $state(false);
  let failure = $state('');
  const outgoingPositions = new WeakMap<Element, DOMRect>();
  const manageId = $props.id();

  const activeProfiles = $derived(profiles.filter(profile => profile.promotion !== 'independent' && !profile.unavailable));
  const selected = $derived(activeProfiles.find(profile => profile.id === page.url.searchParams.get('profile')));
  const selectedId = $derived(selected?.id);
  const owner = $derived(profiles.find(profile => profile.id === ownerId));
  const highlighted = $derived(verifyingOwner ? owner : selected);
  const needsPin = $derived(!!(highlighted && highlighted.locked && !usingPassword && (verifyingOwner || unlocked !== highlighted.id)));
  const needsPassword = $derived(!!highlighted && !needsPin && (usingPassword || !!highlighted.passwordRequired) && (verifyingOwner || unlocked !== highlighted.id));
  const heading = $derived(verifyingOwner ? 'Confirm it’s you' : (needsPin || needsPassword) ? 'Unlock ' + selected?.name : selected?.name ?? 'Who’s watching?');

  $effect(() => {
    // Follow the id, so refreshed details for the same profile do not try to open it again.
    const id = selectedId;
    // Opening replaces the sign-in token, so a second attempt during the page change would sign this device out.
    if (!previewPin && id && unlocked !== id && !needsPin && !needsPassword)
      untrack(() => { void selectProfile(id); });
  });
  $effect.pre(() => {
    // The browser's Back button changes the profile without using this page's buttons.
    void selectedId;
    untrack(resetPassword);
  });
  $effect(() => {
    if (managing) onmanage?.();
  });

  $effect.pre(() => {
    if (!highlighted || !grid) return;
    for (const tile of grid.children) outgoingPositions.set(tile, tile.getBoundingClientRect());
  });

  $effect(() => {
    background = (highlighted ?? hovered ?? focused)?.artwork?.image;
  });
  $effect(() => {
    if (unlocked && unlocked !== selected?.id) unlocked = undefined;
  });

  async function selectProfile(id: string, pin?: string, password?: string, manage = false) {
    if (pending) return false;
    pending = true;
    failure = '';
    try {
      const result = await onchoose(id, pin, password, manage);
      if (result === true) {
        if (manage) {
          verifyingOwner = false;
          openProfileManager();
        } else unlocked = id;
      } else if (!pin) {
        failure = typeof result === 'string' ? result : 'Could not open this profile.';
      }
      return result;
    } finally {
      pending = false;
    }
  }

  function unlock(digits: string) {
    if (!highlighted) return false;
    return selectProfile(highlighted.id,digits,undefined,verifyingOwner);
  }

  function openProfileManager() {
    if (onopenmanager) onopenmanager();
    else managing = true;
  }
  function showManager() {
    if (!owner) return;
    if (selected?.id === ownerId && unlocked === ownerId) openProfileManager();
    else if (owner.locked || owner.passwordRequired) verifyingOwner = true;
    else void selectProfile(owner.id,undefined,undefined,true);
  }

  function unlockPassword(event: SubmitEvent) {
    event.preventDefault();
    if (!(event.currentTarget instanceof HTMLFormElement)) return;
    const password = String(new FormData(event.currentTarget).get('password') || '');
    if (highlighted) void selectProfile(highlighted.id,undefined,password,verifyingOwner);
  }

  function resetPassword() {
    usingPassword = false;
    failure = '';
  }

  function clearSelection() {
    resetPassword();
    unlocked = undefined;
    failure = '';
    hovered = undefined;
    focused = undefined;
  }

  function focusManageProfiles() {
    document.getElementById(manageId)?.focus({ preventScroll: true });
  }

  function cancelVerification() {
    verifyingOwner = false;
    resetPassword();
    void tick().then(focusManageProfiles);
  }

  function timing(duration: number) {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration;
  }

  function move(_node: HTMLElement, { from, to }: { from: DOMRect; to: DOMRect }) {
    const x = from.left - to.left;
    const y = from.top - to.top;
    return { duration: timing(280), easing: cubicOut, css: (_time: number, remaining: number) => `translate: ${x * remaining}px ${y * remaining}px` };
  }

  function fadeCard(node: Element) {
    return fade(node, { duration: timing(180) });
  }

  function fadeInPlace(node: Element) {
    const transition = fadeCard(node);
    const position = outgoingPositions.get(node);
    if (!position) return transition;
    // The centered profile and its PIN change the grid's height during the outro.
    return {
      ...transition,
      css: (progress: number, remaining: number) => `${transition.css?.(progress, remaining)};
        position: fixed; inset: auto; left: ${position.left}px; top: ${position.top}px;
        width: ${position.width}px; transform: none; translate: none; pointer-events: none`,
    };
  }
</script>

<svelte:window onkeydown={event => {
  if (event.key !== 'Escape' || managing || !highlighted) return;
  if (verifyingOwner) cancelVerification();
  else { clearSelection(); void goto(pickerUrl); }
}} />

<nav class="profile-actions" aria-label="Profile navigation">
  {#if verifyingOwner}
    <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Back to profile picker" onclick={cancelVerification} /></AuthSurface>
  {:else if selected}
    <AuthSurface anchor><Button size="segment" icon="arrowLeft" label={(needsPin || needsPassword) ? 'Back to profile picker' : 'Switch profile'} href={pickerUrl} onclick={clearSelection} /></AuthSurface>
  {:else}
    {#if returnUrl}
      <AuthSurface anchor><Button size="segment" icon="logout" href={returnUrl} onclick={onreturn}>Sign out</Button></AuthSurface>
    {:else}
      <form method="POST" action="/logout">
        <AuthSurface anchor><Button size="segment" type="submit" icon="logout">Sign out</Button></AuthSurface>
      </form>
    {/if}
  {/if}
  {#if !highlighted || selected?.id === ownerId && !needsPin}
    <AuthSurface anchor>
      <Button id={manageId} size="segment" onclick={showManager} disabled={pending}>Manage profiles</Button>
    </AuthSurface>
  {/if}
</nav>

<div class="auth-stack profiles">
  <h1>{heading}</h1>
  <ul class="profile-grid" class:peek={activeProfiles.length > 3} aria-label="Profiles" inert={!!highlighted} bind:this={grid}>
    {#each highlighted ? [highlighted] : activeProfiles as profile (profile.id)}
      {@const profileHref = pickerUrl + (pickerUrl.includes('?') ? '&' : '?') + 'profile=' + profile.id}
      <li class:featured={profile.id === highlighted?.id} animate:move in:fadeCard out:fadeInPlace
        onpointerenter={event => { if (event.pointerType !== 'touch') hovered = profile; }}
        onpointerleave={() => { if (hovered?.id === profile.id) hovered = undefined; }}
        onfocusin={() => focused = profile} onfocusout={() => { if (focused?.id === profile.id) focused = undefined; }}>
        <MediaCard item={{ id: profile.id, kind: 'person', title: profile.name + (profile.locked ? ' · PIN required' : ''),
          poster: profile.artwork?.image, href: profileHref }}
          personalise={false} metric="none" showCaption={false} showArtworkMenu={false} showPrimaryAction={false} />
        {#if profile.id !== highlighted?.id}
          <a class="profile-name" href={profileHref}>{profile.name}{#if profile.locked}<span class="muted" title="PIN required"><Icon name="key" size={14} /></span>{/if}</a>
        {/if}
      </li>
    {/each}
  </ul>
  {#if needsPin && highlighted}
    <div in:fadeCard>
      <ProfilePin label={verifyingOwner ? 'Owner PIN' : 'PIN for ' + highlighted.name}
        hint={previewPin && (verifyingOwner || !highlighted.linkedAccount) ? `Preview PIN is ${previewPin}.` : undefined} oncomplete={unlock} />
      {#if highlighted.hasPassword && !previewPin}
        <div class="password-fallback"><AuthSurface anchor><Button size="segment" onclick={() => { failure = ''; usingPassword = true; }}>Use password instead</Button></AuthSurface></div>
      {/if}
    </div>
  {:else if needsPassword}
    <!-- POST keeps the password out of the address if this is submitted before the page is ready. -->
    <form class="auth-stack password-form" method="POST" onsubmit={unlockPassword}>
      <AuthSurface>
        <InlineField label="Account password" icon="key">
          <input name="password" type="password" placeholder="Coast password" autocomplete="current-password" required />
          <Button size="icon" emphasis="subtle" type="submit" icon="arrow" label="Continue" title="Continue" disabled={pending} />
        </InlineField>
      </AuthSurface>
      {#if usingPassword && highlighted?.locked}
        <div class="password-option"><AuthSurface anchor><Button size="segment" onclick={resetPassword}>Use PIN instead</Button></AuthSurface></div>
      {/if}
    </form>
  {:else if selected}
    <p class="selection-summary" role="status">{previewPin ? 'Profile selected' : pending ? 'Opening profile…' : ''}</p>
  {/if}
  {#if failure}<p class="selection-summary" role="alert">{failure}</p>{/if}
</div>

{#if actions && libraries}<SettingsSidebar open={managing} label="Manage profiles" onclose={() => managing = false}
  onclosed={focusManageProfiles}>
  <ProfileManager {profiles} {libraries} {ownerId} {actions} {previewPassword} {scope} onclose={() => managing = false} />
</SettingsSidebar>{/if}

<style>
  .profiles {
    /* Keep the heading and help text above the artwork backdrop. */
    position: relative;
    --media-card-hover-scale: 1.09;
    --media-card-hover-dim: 0.12;
    gap: clamp(calc(2 * var(--auth-action-gap)), 4vw, var(--gutter));
  }
  .profiles h1 { margin: 0 0 var(--gutter); line-height: var(--leading-tight); }
  .profile-grid {
    --profile-column-gap: clamp(var(--auth-gap), 4vw, var(--gutter));
    --profile-row-inset: max(var(--profile-gutter, var(--gutter)), env(safe-area-inset-left), env(safe-area-inset-right));
    /* Three profiles fill the sign-in card. */
    --profile-size: calc((min(420px, 100vw - 2 * var(--profile-row-inset)) - 2 * var(--profile-column-gap)) / 3);
    position: relative;
    display: flex;
    justify-content: safe center;
    gap: var(--profile-column-gap);
    /* One row across the whole screen. The vertical padding leaves room for the hover size. */
    margin: calc(-1 * var(--auth-gap)) calc(50% - 50vw);
    padding: var(--auth-gap) var(--profile-row-inset);
    scroll-padding-inline: var(--profile-row-inset);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    list-style: none;
  }
  .profile-grid li {
    display: grid;
    flex: 0 0 var(--profile-size);
    align-content: start;
    gap: var(--auth-action-gap);
    min-width: 0;
  }
  .profile-grid li :global(.media-card) { transition: scale var(--motion) var(--ease); }
  .profile-grid li.featured :global(.media-card) { scale: 1.10; }
  @media (max-width: 767px) {
    /* Show part of the fourth profile, so it is clear that the row scrolls. */
    .profile-grid.peek { --profile-size: calc((100vw - var(--profile-row-inset) - 3 * var(--profile-column-gap)) / 3.5); }
  }
  @media (prefers-reduced-motion: reduce) {
    .profile-grid li :global(.media-card) { transition: none; }
  }
  .profile-name { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: var(--row-text-gap) var(--auth-action-gap); color: inherit; text-decoration: none; border-radius: var(--menu-row-radius); font-size: var(--text-md); font-weight: var(--weight-semibold); text-align: center; overflow-wrap: anywhere; }
  .profile-name > span { display: inline-flex; }
  .profile-actions {
    position: fixed;
    inset-block-start: max(var(--profile-gutter, var(--auth-gap)), env(safe-area-inset-top));
    inset-inline: max(var(--profile-gutter, var(--gutter)), env(safe-area-inset-left)) max(var(--profile-gutter, var(--gutter)), env(safe-area-inset-right));
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--auth-gap);
    pointer-events: none;
  }
  .profile-actions > :global(*) { pointer-events: auto; }
  .password-option { display: grid; justify-items: center; }
  .password-fallback { display: grid; justify-items: center; margin-block-start: var(--auth-gap); }
  .selection-summary { margin: 0; text-align: center; color: var(--muted); }
</style>
