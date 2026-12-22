<script lang="ts">
  import GlassMenuItem from './GlassMenuItem.svelte';
  import { requireOverlay, setSubmenuTrigger } from './state';
  import type { ComponentProps } from 'svelte';
  type Props = Omit<ComponentProps<typeof GlassMenuItem>, 'onSelect' | 'closeOnSelect' | 'trailing' | 'render' | 'role' | 'checked'>;
  let { children, onkeydown, onclick, ...rest }: Props = $props();
  const overlay = requireOverlay();
  let element = $state<HTMLButtonElement>();
  $effect(() => {
    if (!element) return;
    const release = setSubmenuTrigger(element, overlay);
    return () => release();
  });
</script>

<GlassMenuItem {...rest} bind:element trailing="chevron" closeOnSelect={false}
  data-lg-menu-subtrigger data-lg-menu-stacked={overlay.presentation === 'stack' && overlay.open ? '' : undefined}
  aria-haspopup="menu" aria-expanded={overlay.open}
  aria-controls={overlay.open ? `${overlay.id}-popup` : undefined} id={`${overlay.id}-trigger`}
  data-lg-submenu={overlay.id} data-lg-menu-stack={overlay.presentation === 'stack' ? '' : undefined}
  data-lg-menu-open={overlay.open ? '' : undefined}
  onclick={(event) => {
    onclick?.(event);
    if (!event.defaultPrevented) {
      overlay.setTrigger(event.currentTarget);
      overlay.setOpen(!overlay.open, overlay.presentation === 'stack' ? 'panel' : 'none');
    }
  }}
  onkeydown={(event) => {
    onkeydown?.(event);
    if (event.defaultPrevented || rest.disabled) return;
    if (event.key === (getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight') || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      overlay.setTrigger(event.currentTarget);
      overlay.setOpen(true, 'first');
    }
  }}

>
  {@render children?.()}
</GlassMenuItem>
