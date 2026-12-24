<!--
  A lit spot in the glass that glides to whatever you point at or tab to. Goes inside a glass surface that holds things you can press.
-->
<script lang="ts">
  import GlassHighlight from './liquid-glass/GlassHighlight.svelte';
  import { useMaterialSurface } from './liquid-glass/surface-context';
  const surface = useMaterialSurface();
  let target = $state<HTMLElement | null>(null);

  $effect(() => {
    const host = surface?.()?.element;
    if (!host) return;
    const find = (event: Event) => {
      const found = event.target instanceof Element ? event.target.closest<HTMLElement>('button, a, [role="button"]') : null;
      target = found && found !== host && host.contains(found) ? found : null;
    };
    const clear = () => (target = null);
    host.addEventListener('pointerover', find);
    host.addEventListener('focusin', find);
    host.addEventListener('pointerleave', clear);
    host.addEventListener('focusout', clear);
    return () => {
      host.removeEventListener('pointerover', find);
      host.removeEventListener('focusin', find);
      host.removeEventListener('pointerleave', clear);
      host.removeEventListener('focusout', clear);
    };
  });
</script>

<GlassHighlight {target} />
