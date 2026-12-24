<!-- On or off, with the clear drop that lifts while you hold it. The jelly physics, straight from the refactor. -->
<script lang="ts">
  import GlassSwitch from '../jelly/GlassSwitch.svelte';
  let { label, on, onchange }: { label: string; on: boolean; onchange: (on: boolean) => void } = $props();
</script>

<GlassSwitch class="bar-toggle" aria-label={label} checked={on} onCheckedChange={onchange} />

<style>
  :global(.bar-toggle) { --lg-switch-on: var(--accent); --lg-switch-off: var(--fill-hover); --lg-switch-thumb: var(--ink); flex: none; pointer-events: auto; }
</style>
