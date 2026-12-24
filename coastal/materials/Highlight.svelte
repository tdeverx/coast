<!--
  A lit spot in the glass that glides to whatever you point at or tab to. Goes inside a glass surface that holds things you can press.
-->
<script lang="ts">
  import GlassHighlight from './liquid-glass/GlassHighlight.svelte';
  import { whenStill } from './pointed';
  import { useMaterialSurface } from './liquid-glass/surface-context';
  const surface = useMaterialSurface();
  let target = $state<HTMLElement | null>(null);

  $effect(() => {
    const host = surface?.()?.element;
    if (!host) return;
    let off = () => {};
    const find = (event: Event) => {
      const found = event.target instanceof Element ? event.target.closest<HTMLElement>('button, a, [role="button"]') : null;
      off();
      if (found === target) return;
      target = null;
      if (found && found !== host && host.contains(found)) off = whenStill(found, () => (target = found));
    };
    const clear = () => { off(); target = null; };
    host.addEventListener('pointerover', find);
    host.addEventListener('focusin', find);
    host.addEventListener('pointerleave', clear);
    host.addEventListener('focusout', clear);
    return () => {
      off();
      host.removeEventListener('pointerover', find);
      host.removeEventListener('focusin', find);
      host.removeEventListener('pointerleave', clear);
      host.removeEventListener('focusout', clear);
    };
  });
</script>

<GlassHighlight {target} />
