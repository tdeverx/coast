<script lang="ts">
  import { GlassToolbar, GlassToolbarButton, GlassToolbarSeparator, GlassToolbarSpacer, GlassTabBar, GlassTab,
    GlassSearchField, GlassComposer, GlassNotice } from './index';
  import Symbol from './Symbol.svelte';
  import { GlassMenu, GlassMenuTrigger, GlassMenuPopup, GlassMenuItem } from '../overlays';
  let compact = $state(false);
  let notice = $state(true);
  let latest = $state('The reference only. Nothing in Coast uses it.');
  let tool = $state('Cut');
  let tab = $state('Home');
</script>
{#snippet home()}<Symbol path="m3 11 9-8 9 8v9h-6v-6H9v6H3Z" />{/snippet}
{#snippet library()}<Symbol path="M5 4h4v16H5zM11 4h4v16h-4zM17 3l4 1-3 16-3-1" />{/snippet}
{#snippet search()}<Symbol path="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6" />{/snippet}

<div class="reference-compositions">
  <div class="sample">
    <div class="label">horizontal & split toolbar</div>
    <GlassToolbar aria-label="Editing tools" style="--lg-toolbar-item-padding: 12px; --lg-toolbar-item-size: 34px; --lg-toolbar-space: 18px;">
      <GlassToolbarButton aria-pressed={tool === 'Cut'} onclick={() => tool = 'Cut'}>Cut</GlassToolbarButton>
      <GlassToolbarSeparator />
      <GlassToolbarButton aria-pressed={tool === 'Copy'} onclick={() => tool = 'Copy'}>Copy</GlassToolbarButton>
      <GlassToolbarSpacer sizing="fixed" />
      <GlassToolbarButton aria-pressed={tool === 'Paste'} onclick={() => tool = 'Paste'}>Paste</GlassToolbarButton>
      <GlassMenu>
        <GlassMenuTrigger aria-label="Toolbar actions">
          {#snippet render(attrs, face)}<GlassToolbarButton {...attrs}>{@render face()}</GlassToolbarButton>{/snippet}
          More
        </GlassMenuTrigger>
        <GlassMenuPopup aria-label="Toolbar actions">
          <GlassMenuItem onSelect={() => tool = 'Paste'}>Paste without formatting</GlassMenuItem>
        </GlassMenuPopup>
      </GlassMenu>
    </GlassToolbar>
  </div>
  <div class="sample">
    <div class="label">floating tab bar</div>
    <GlassTabBar aria-label="Reference sections" value={tab} onValueChange={(value) => tab = value} minimized={compact} onMinimizedChange={(value) => compact = value}>
      <GlassTab value="Home" label="Home" icon={home} />
      <GlassTab value="Library" label="Library" icon={library} />
      <GlassTab value="Discover" label="Discover" icon={search} />
    </GlassTabBar>
    <button class="secondary" onclick={() => compact = !compact}>{compact ? 'expand tabs' : 'minimize tabs'}</button>
  </div>
  <div class="sample fields">
    <div class="label">search & composer</div>
    <GlassSearchField label="Search reference" expandable focusRing />
    <GlassComposer label="Reference message" onSend={(message) => { latest = message; notice = true; }} />
    {#if notice}
      <GlassNotice action={{ label: 'Reset', onClick: () => latest = 'The reference only. Nothing in Coast uses it.' }} onDismiss={() => notice = false}>
        {latest}
      </GlassNotice>
    {:else}
      <button class="secondary" onclick={() => notice = true}>show notice</button>
    {/if}
  </div>
</div>

<style>
  .reference-compositions { display: grid; gap: 23px; width: min(100%, 420px); padding: 16px; margin: auto; }
  .sample { display: grid; justify-items: start; gap: 10px; min-width: 0; }
  .label { font-size: 12px; text-shadow: 0 1px 4px #000; }
  .fields { justify-items: stretch; }
  .secondary { font: inherit; color: inherit; background: rgb(20 30 40 / .75); border: 1px solid #b7d6e17d; border-radius: 999px; padding: 4px 12px; justify-self: start; cursor: pointer; }
</style>
