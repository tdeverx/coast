<script lang="ts" module>
  export type GlassToolbarButtonProps = import('svelte/elements').HTMLButtonAttributes;
</script>
<script lang="ts">
  import { getContext } from 'svelte';
  import { useMaterialScene } from '../scene-context';
  import { actionPress } from './action-press';
  import { toolbarMovesTools } from './toolbar-context';
  const moved = getContext<boolean>(toolbarMovesTools);
  const scene = useMaterialScene() ?? (() => undefined);
  const standalonePress = (node: HTMLButtonElement) => moved ? undefined : actionPress(node, scene);
  let { type = 'button', children, ...attrs }: GlassToolbarButtonProps = $props();
</script>
<button use:standalonePress {...attrs} {type} data-lg-toolbar-item>{@render children?.()}</button>
