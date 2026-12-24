<script lang="ts">
  import Material from '../Material.svelte';
  import Symbol from './Symbol.svelte';
  import { actionPress } from './action-press';
  import { useMaterialScene } from '../scene-context';
  import type { GlassNoticeProps } from './field-types';
  const scene = useMaterialScene() ?? (() => undefined);
  let { children, action, onDismiss, class: className, ...look }: GlassNoticeProps = $props();
</script>
<Material class={className} options={{ ...look, radius: 22 }} data-lg-notice>
  <output>{@render children()}</output>
  {#if action}<button use:actionPress={scene} type="button" onclick={action.onClick}>{action.label}</button>{/if}
  {#if onDismiss}<button use:actionPress={scene} type="button" aria-label="Dismiss" onclick={onDismiss}><Symbol path="M6 6l12 12M6 18 18 6" /></button>{/if}
</Material>
