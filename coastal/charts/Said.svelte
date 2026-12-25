<!--
  What everyone said about something, over its picture, the way a chat stands over a film. Each is a drop of glass with their face.
  Yours is still missing: pick your stars in the pill at the foot, and what you say splits off it and goes up to the others.
-->
<script lang="ts">
  import Avatar from '../elements/Avatar.svelte';
  import Bubble from '../elements/Bubble.svelte';
  import type { ChatLine, Who } from '../elements/chat';
  import Rating from '../elements/Rating.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import Shade from '../materials/Shade.svelte';
  let { art, lines, you, value = $bindable(0), says, label }: {
    /** The picture of what it is about. */
    art: string;
    /** What the others said, the first on top. A few: all of them are glass. */
    lines: ChatLine[];
    you: Who;
    /** Your stars, 0 while you have not said. */
    value?: number;
    /** What your own drop says for so many stars. */
    says: (stars: number) => string;
    /** For a screen reader: what is being rated. */
    label: string;
  } = $props();
  /** Your own, for as long as it is there, and whether it has left the pill. It comes out of the pill and flows back into it. */
  let mine = $state.raw<ChatLine>(), out = $state(false);
  $effect(() => {
    if (value) { mine = { id: 'you', text: says(value) }; out = true; } else out = false;
  });
</script>

<span class="said" data-corner>
  <img src={art} alt="" draggable="false" /><Shade edge="top" /><Shade edge="bottom" />
  <span class="talk">
    <Group down gap="gap">
      {#each lines as line (line.id)}<Bubble {line} />{/each}
      <span class="foot">
        {#if mine}<Bubble line={mine} {you} connected={!out} onjoin={() => { if (!out) mine = undefined; }} />{/if}
        <Surface material="glass" shape="round" nest fit><span class="pill" data-ends><Avatar name={you.name} art={you.art} /><Rating bind:value {label} /></span></Surface>
      </span>
    </Group>
  </span>
</span>

<style>
  .said { --corner: var(--outer-corner, var(--radius)); --side: var(--size-panel); position: absolute; inset: 0; overflow: clip; background: var(--fill-quiet); }
  img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  /* At the foot, as far in as the sentence stands. */
  .talk { position: absolute; inset: auto var(--space-nest) var(--space-nest); display: grid; }
  /* Yours stands nearer the pill than the others stand to each other, so that is what it comes out of. */
  .foot { display: grid; justify-items: start; gap: var(--space-nest); }
  .pill { display: flex; align-items: center; gap: var(--space-nest); }
</style>
