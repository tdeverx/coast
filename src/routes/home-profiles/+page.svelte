<script lang="ts">
  import { goto } from '$app/navigation';
  import SettingsPanel from '#lib/settings/SettingsPanel.svelte';
  import { settingsTarget } from '#lib/settings/navigation.js';
  import { refreshRouteDependencies } from '#lib/ui/client.js';
  import { navigateMedia } from '#lib/ui/media-navigation.js';
  import { deserialize } from '$app/forms';
  import { page } from '$app/state';
  import LoginBackdrop from '#lib/auth/ui/LoginBackdrop.svelte';
  import ProfilePicker from '#lib/auth/ui/ProfilePicker.svelte';
  import { primaryProfile, type Profile } from '#lib/auth/home-profile.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  let refreshed = $state<Profile[]>();
  const profiles = $derived(refreshed ?? data.profiles);
  let fallbackClosed=$state(false);
  const direct = $derived(!fallbackClosed && (data.mayManage || page.data.activeHomeProfile) ? settingsTarget(page.url.pathname+page.url.search,page.url) : null);
  let background = $state<string>();
  const pickerUrl = $derived('/home-profiles' + (data.next ? '?next=' + encodeURIComponent(data.next) : ''));

  async function send(fields: Record<string, string>) {
    const response = await fetch('/home-profiles?/command', {
      method:'POST', body:new URLSearchParams({...fields}), headers:{accept:'application/json','x-sveltekit-action':'true'},
    });
    const result = deserialize(await response.text());
    if (result.type !== 'success') {
      const message = result.type === 'failure' ? result.data?.error : undefined;
      throw new Error(typeof message === 'string' ? message : 'Could not update profiles. Try again.');
    }

    return result.data;
  }

  async function choose(id: string,pin?: string,password?: string,manage?: boolean,remember?: boolean) {
    if (manage && data.mayManage && !data.ownerPasswordRequired && !pin && !password) return true;
    try {
      const {stopPlayback} = await import('#lib/playback/client.svelte.js');
      await stopPlayback().catch(() => {});
      const result = await send({command:'choose',id,...(pin ? {pin} : {}),...(password ? {password} : {}),...(remember ? {remember:'true'} : {}),
        ...(data.next ? {next:data.next} : {})});
      if (manage && data.mayManage && !data.ownerPasswordRequired) return true;
      window.location.replace(manage ? '/home-profiles?manage=1' : String(result?.destination || '/'));
      return true;
    } catch (error) {
      // The PIN or remembered password may have changed on another device.
      refreshed = undefined;
      await refreshRouteDependencies(['home-profiles']).catch(() => {});
      return error instanceof Error ? error.message : 'Could not open this profile.';
    }
  }
</script>

<svelte:head><title>{data.adminOwner ? 'Manage home profiles · Coast' : 'Choose a profile · Coast'}</title></svelte:head>

<div class="auth-page profiles-mode">
  <LoginBackdrop artwork={data.artwork} still stillArtwork={background}>
    <div class="auth-card">
      {#if data.adminOwner}
        <SettingsPanel target={direct} onclose={() => void goto('/settings/users')} />
      {:else if data.ownOnly}
        <SettingsPanel target={direct} onclose={() => void goto('/for-you')} />
      {:else}
        <ProfilePicker {profiles} ownerId={primaryProfile} {pickerUrl}
          onchoose={choose} onopenmanager={() => void navigateMedia('/home-profiles?manage=1')} bind:background />
        {#if direct}<SettingsPanel target={direct} onprofiles={value => refreshed=value}
          onclose={() => { fallbackClosed=true; void goto(pickerUrl,{replace:true}); }} />{/if}
      {/if}
    </div>
  </LoginBackdrop>
</div>

<style>
  .profiles-mode {
    position: relative;
    --profile-gutter: clamp(var(--auth-gap), 4vw, var(--gutter));
    grid-template-rows: minmax(min-content, 1fr);
    padding-inline: max(var(--profile-gutter), env(safe-area-inset-left)) max(var(--profile-gutter), env(safe-area-inset-right));
    padding-block: calc(var(--segment-height) + var(--auth-gap) + max(var(--profile-gutter), env(safe-area-inset-top)));
  }
  @media (max-width: 767px) {
    /* The panel covers the picker on phones. Tint the blur so its text stays readable. */
    .profiles-mode :global(.sidebar-effect) {
      background: rgb(0 0 0 / calc(0.3 * var(--sidebar-blur-visibility, 1)));
    }
  }
  @media (max-height: 520px) {
    .profiles-mode { padding-block-end: max(var(--profile-gutter), env(safe-area-inset-bottom)); }
  }
</style>
