<!-- What someone sets up, small, for above its options where the side covers the page. What is larger than the room it has is drawn smaller, so all of it is in sight. `Studio` draws it by itself. Use it alone for something that is not in a `Studio`, like a film that plays on behind the side. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../materials/resized';
  import Shade from '../materials/Shade.svelte';
  let { art, low = false, fill = false, page = false, behind, children }: {
    /** A picture behind it. */
    art?: string;
    /** It stands at the foot, where it is when it is used, like subtitles. */
    low?: boolean;
    /** It takes all of it, from edge to edge, and says itself what stands where. */
    fill?: boolean;
    /** With `fill`: it is the top of a page and as high as the screen, like a `Hero`, so all of it is drawn smaller. */
    page?: boolean;
    /** What it stands on, in place of a picture. */
    behind?: Snippet;
    children: Snippet;
  } = $props();
  /** All of it is in sight: what is larger than the room there is, like a large card on a phone, is drawn as much smaller. It is measured itself, since what stands round it is never wider than the room. */
  const whole: Attachment<HTMLElement> = (node) => {
    const room = node.parentElement!;
    return resized(() => {
      const around = getComputedStyle(room), wide = room.clientWidth - parseFloat(around.paddingInlineStart) * 2, high = room.clientHeight - parseFloat(around.paddingBlockStart) * 2;
      const all = [...node.children].flatMap((one) => [one, ...one.children]).filter((one) => one instanceof HTMLElement);
      const across = Math.max(node.offsetWidth, ...all.map((one) => one.offsetWidth)), down = node.offsetHeight, share = Math.min(1, wide / across, high / down);
      node.style.transform = share < 1 ? `translate(${(node.offsetWidth - across * share) / 2}px, ${(Math.min(high, down) - down * share) / 2}px) scale(${share})` : '';
    }, room, node);
  };
  /** As high as the screen and as much wider than the room as that makes it, so it still goes from edge to edge once it is drawn smaller. */
  const screenful: Attachment<HTMLElement> = (node) => {
    const room = node.parentElement!;
    return resized(() => {
      const share = room.clientHeight / node.offsetHeight;
      node.style.width = `${room.clientWidth / share}px`;
      node.style.transform = `scale(${share})`;
    }, room, node);
  };
</script>

<div class="preview" data-corner>
  {#if behind}{@render behind()}{:else if art}<img data-cover="out" src={art} alt="" draggable="false" />{#if !low}<Shade />{/if}{/if}
  {#if fill && page}<div class="screenful" {@attach screenful}>{@render children()}</div>{:else if fill}<div class="all">{@render children()}</div>{:else if low}<div class="middle low">{@render children()}</div>{:else}<div class="middle"><div class="whole" {@attach whole}>{@render children()}</div></div>{/if}
</div>

<style>
  /* Half of what a screen has between its two blurs, so as much is left for the options. */
  .preview { --corner: var(--radius); --side: var(--size-panel); display: grid; position: relative; height: calc((100svh - 2 * var(--reach-blur) - 2 * var(--space-section)) / 2); background: var(--fill-quiet); overflow: hidden; pointer-events: auto; }
  /* What is drawn and the picture lie on each other, and one shows as the other goes. */
  .preview > :global(.swap) { position: absolute; inset: 0; }
  .all { position: absolute; inset: 0; overflow: hidden; }
  .screenful { position: absolute; top: 0; left: 0; height: 100svh; transform-origin: 0 0; overflow: hidden; }
  .middle { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-items: safe center; justify-items: center; padding: var(--space-gap); overflow: hidden; }
  .whole { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; width: 100%; transform-origin: 0 0; }
  .low { align-items: end; text-align: center; }
</style>
