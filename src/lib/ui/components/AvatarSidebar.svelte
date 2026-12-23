<script lang="ts">
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import { setArtworkSample } from '#lib/auth/ui/artwork-context.js';
  import SettingsSidebar from '#lib/settings/SettingsSidebar.svelte';
  import '#lib/settings/settings-surface.css';
  import AvatarPicker from './AvatarPicker.svelte';
  import Button from './Button.svelte';

  // The drawer uses the composed page backdrop through the shared Settings glass.
  setArtworkSample(undefined);
  let { open = $bindable(false), avatar = $bindable(null), reading = $bindable(false), name, disabled = false, choices }: {
    open: boolean; avatar?: string | null; reading?: boolean; name: string; disabled?: boolean;
    choices: { id: string; provider: string; name: string }[];
  } = $props();
  let scroll = $state<HTMLDivElement>();
  const close = () => { open = false; };
</script>

<SettingsSidebar {open} label="Choose profile image" onclose={close}>
  <div class="settings-frame avatar-sidebar">
    <header class="settings-chrome">
      <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Close profile images" onclick={close} /></AuthSurface>
      <h1 class="settings-page-title" tabindex="-1">Choose image</h1>
    </header>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
    <div class="settings-scroll" bind:this={scroll} role="region" aria-label="Profile images" tabindex="0" data-select-viewport>
      <AvatarPicker bind:avatar bind:reading {name} {disabled} {choices} scrollRoot={scroll} onselect={close} />
    </div>
  </div>
</SettingsSidebar>

<style>
  .avatar-sidebar {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: min(100%, var(--auth-width));
    block-size: 100%;
    min-block-size: 0;
  }
  .settings-scroll {
    display: grid;
    align-content: start;
    gap: var(--settings-group-gap);
    min-inline-size: 0;
    padding-block: var(--auth-gap) var(--gutter);
    scroll-padding-block: var(--auth-gap) var(--gutter);
  }
</style>
