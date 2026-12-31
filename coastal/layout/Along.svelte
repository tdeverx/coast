<!-- The middle of a bar that goes along something: what it is and where, over the line. One piece, so every bar is the same. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Text from '../elements/Text.svelte';
  import Swap from '../materials/Swap.svelte';
  let { id, name, line, at, rest, ends, over = false, children }: {
    /** Another one comes into focus in its place. */
    id: string;
    name: string;
    /** What is said about it, where there is room. */
    line?: string;
    /** Where it is. */
    at: string;
    /** And what is left. */
    rest: string;
    /** And when that is over. The first thing to go where there is little room. */
    ends?: string;
    /** It stands over the buttons, as on a phone, and not between them. */
    over?: boolean;
    /** The line: a `Scrubber`, `tall`. */
    children?: Snippet;
  } = $props();
</script>

<div class="along" class:over>
  <div class="lead"><div class="most">
    <div class="names"><Swap fit="high" {id} what={{ name, line }}>{#snippet children(what)}<div class="name"><Text as="h2" lines={1}>{what.name}</Text>{#if what.line}<Text role="small" quiet lines={1}>{what.line}</Text>{/if}</div>{/snippet}</Swap>{#if ends}<div class="whole" aria-hidden="true"><Text lines={1}>{name}</Text></div>{/if}</div>
    <Text counts>{at}</Text><Text quiet counts>{rest}</Text></div>{#if ends}<Text quiet counts>{ends}</Text>{/if}
  </div>
  {@render children?.()}
</div>

<style>
  /* It is there to be read, so all of the ink stays although the glass can be pressed. */
  /* Only the line is cut off at its sides while the pill grows. A jump beside it comes out of a blur, which reaches past its own room. */
  /* As high as the pill, so the line is easy to hit. */
  .along { --share: 100%; position: relative; flex: 1; align-self: stretch; align-content: center; min-width: 0; margin-block: calc(-1 * var(--space-nest)); padding-inline: calc(var(--between, var(--space-gap)) / 2); overflow-x: clip; }
  /* Over the buttons it has the same room as beside them. Its own foot already keeps `--space-tight` under it to press on. */
  .over { flex: none; align-self: auto; margin-block-end: 0; padding: var(--space-gap) var(--space-gap) calc(var(--space-gap) - var(--space-tight)); }
  /* When it is over goes out of sight first, before anything of its name does. What is left of it only goes where the name would have too little room. */
  .lead, .most { display: flex; flex-wrap: wrap; align-items: end; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .most { flex: 1 1 auto; min-width: 0; max-width: 100%; }
  .name { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-nest); max-height: 1lh; overflow: hidden; }
  .names { flex: 1 1 var(--width-least); min-width: 0; }
  /* What changes in place has no width of its own, so this says how much all of the name takes. */
  .whole { height: 0; overflow: hidden; visibility: hidden; }
  /* Its name comes first. What is said about it takes what is left, and is left out where that is too little to read. */
  .name > :global(:last-child:not(:first-child)) { flex: 1 1 var(--width-least); }
</style>
