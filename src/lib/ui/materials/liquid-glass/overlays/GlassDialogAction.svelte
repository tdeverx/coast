<script lang="ts">
  import { useMaterialScene } from '../scene-context';
  import { actionPress } from '../compositions/action-press';
  import { requireOverlay, type ButtonProps, type DialogActionVariant } from './state';
  let { variant = 'secondary', type = 'button', closeOnClick = true, tint, onclick, style, children, ...rest }:
    ButtonProps & { variant?: DialogActionVariant; closeOnClick?: boolean; tint?: string | null } = $props();
  const state = requireOverlay();
  const scene = useMaterialScene() ?? (() => undefined);
  const press = (node: HTMLButtonElement) => actionPress(node, scene, 'action');
</script>
<button use:press {...rest} {type} data-lg-dialog-action={variant} style={(tint ? `--lg-dialog-action-bg:${tint};` : '') + (style ?? '')}
  onclick={(event) => {
    onclick?.(event);
    if (!event.defaultPrevented && closeOnClick) state.setOpen(false, 'trigger');
  }}
>{@render children?.()}</button>
