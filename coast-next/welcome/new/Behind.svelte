<!--
  Concept piece, not in the kit: the picture behind a side, from the top of the screen to its foot. It runs out into the page beside it and into the dark under it, on the curve of the blur.
  Another picture comes up as slowly as the words over it. It steps back as `deep` grows, for when there are more words on it. Goes in the blur layer, after the `Edge` of that side, so the glass of the side sees it.
-->
<script lang="ts">
  import { Swap } from '../../../coastal';
  import Fade from '../../../coastal/materials/Fade.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import Plane from '../../../coastal/materials/Plane.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import { unbroken } from '../../../coastal/materials/unbroken';
  let { art, shown, deep = false }: { art?: string; /** Brings it in, and out again. */ shown: boolean; /** The words have come up over it. */ deep?: boolean } = $props();
  const { fade } = useMotion();
  let high = $state(0);
</script>

<Plane past><div class="behind" aria-hidden="true" bind:clientHeight={high} {@attach fade(() => shown, 'refocus')}><Fade edge="left" late>
  <div class="ground"></div>
  <!-- by hand: it is whole behind the greeting, and the dark has the lower half to come up in -->
  <Fade edge="bottom" late stands={high / 2}><Swap id={art} what={art} by="fade">{#snippet children(art)}<img data-cover {@attach unbroken} src={art} alt="" draggable="false" />{/snippet}</Swap></Fade>
  <Shade edge="bottom" solid />
  <!-- The header stands on it, and the words do. -->
  <div class="top"><Shade edge="top" /></div>
  <div class="over" {@attach fade(() => deep, 'refocus')}><Shade /></div>
</Fade></div></Plane>

<style>
  /* As wide as the blur of a side. On a phone that is the whole screen. */
  .behind { position: absolute; inset: var(--space-section) var(--space-section) var(--space-section) auto; width: min(100vw, var(--reach-side)); opacity: 0; visibility: hidden; }
  /* The page shows none of itself through, so what is let through here is the dark, and words can be read on any picture. */
  img { opacity: var(--opacity-shade); }
  .ground, .over { position: absolute; inset: 0; }
  .ground { background: var(--canvas); }
  .top { position: absolute; inset: 0 0 auto; height: var(--reach-blur); }
  .over { opacity: 0; visibility: hidden; }
</style>
