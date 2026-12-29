<!-- Concept piece, not in the kit: the briefing over the whole screen, on the picture of the sentence that is read. As it scrolls, the next one is. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { Fade, Shade } from '../../../coastal';
  import type { Hub } from '../../hub/sidebar.svelte';
  import type { Welcome } from '../welcome.svelte';
  import Briefing from './Briefing.svelte';
  let { welcome, hub, at = $bindable(0) }: { welcome: Welcome; hub: Hub; at?: number } = $props();
  /** The line it is read at goes down along with the scroll, so the first and the last both get their turn. */
  const reads: Attachment<HTMLElement> = (node) => {
    const read = () => {
      const box = node.getBoundingClientRect(), far = node.scrollHeight - node.clientHeight, y = box.top + box.height * (0.35 + (far > 4 ? node.scrollTop / far : 0) * 0.4); // by hand: from a third down to three quarters
      const off = [...node.querySelectorAll('[data-story]')].map((one) => { const { top, height } = one.getBoundingClientRect(); return Math.abs(top + height / 2 - y); });
      if (off.length) at = off.indexOf(Math.min(...off));
    };
    node.addEventListener('scroll', read, { passive: true });
    return () => node.removeEventListener('scroll', read);
  };
</script>

<div class="whole">
  <Shade edge="left" /><Shade edge="left" />
  <Fade edge="bottom" late><Fade edge="top" late><div class="scroll" {@attach reads}><div class="words"><Briefing large {welcome} {hub} bind:at /></div></div></Fade></Fade>
</div>

<style>
  /* The `Stage` keeps what is on it off the edges of the screen. This goes to all of them. */
  .whole { position: absolute; inset: calc(-1 * var(--space-section)); }
  .scroll { height: 100%; overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: auto; }
  /* Past the edge the stage goes beyond, and clear of the button in the corner. */
  .words { max-width: calc(var(--width-wide) - var(--space-section)); margin-inline: calc(var(--space-section) + 2 * var(--space-edge) + var(--size-control)) var(--space-edge); padding-block: calc(var(--reach-blur) + var(--space-edge)); }
</style>
