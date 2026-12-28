<!-- What plays on the whole screen, brought there and taken away in the way that is being tried. -->
<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import { useLink } from '../../coastal/materials/linked.svelte';
  import { usePlays } from '../core/plays.svelte';
  import { going } from './going.svelte';
  import { topOf, turn, type Pressed } from './moves';
  let { children }: { children: Snippet } = $props();
  const link = useLink(), { playback } = usePlays();
  let node = $state<HTMLElement>(), over = $state<HTMLElement>(), pressed: Pressed | undefined, end = () => {};
  const page = () => document.querySelector<HTMLElement>('.turns > .here');
  const go = (went: 'play' | 'back', done: () => void) => {
    const other = page();
    end();
    if (!node || !over || !other || going.still) return done();
    going.busy = true;
    end = turn(link, { way: going.way.id, went, heads: 1, from: went === 'play' ? other : node, to: went === 'play' ? node : other, pressed, over, calm: going.calm || link.still }, going.pace, () => { going.busy = false; done(); });
  };
  let was = false;
  $effect(() => {
    const whole = playback.whole;
    untrack(() => {
      if (whole === was) return;
      was = whole;
      if (whole) {
        // Pressed on the media bar, it is the picture on top of the page that plays.
        const top = page() && topOf(page()!);
        pressed = going.pressed?.picture || !top ? going.pressed : { ...(going.pressed ?? { x: innerWidth / 2, y: innerHeight / 2 }), picture: top.image, src: top.image.src, box: top.box };
        go('play', () => {}); } else go('back', () => { playback.there = false; });
    });
  });
  onMount(() => () => end());
</script>

<div class="film" bind:this={node}>{@render children()}</div>
<div class="over" bind:this={over}></div>

<style>
  .film, .over { position: absolute; inset: 0; }
  .over { pointer-events: none; }
</style>
