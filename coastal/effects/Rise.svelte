<!--
  What people feel, rising through the picture: shot out of where it was pressed, braked by the air, swaying, and out of focus when it goes.
  No glass sees it, so none is drawn again for it.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import type { Felt, Who } from '../elements/chat';
  import Media from '../elements/Media.svelte';
  import Text from '../elements/Text.svelte';
  import { blurring } from '../materials/blurring';
  import { outOfFocus, useLink } from '../materials/linked.svelte';
  import { rise, riser, shareOf } from './rise';

  let { all, you, from, ongone }: {
    /** What is on its way, or about to be. One that is new sets off. */
    all: Felt[];
    /** You, for the head behind what you feel. */
    you?: Who;
    /** Where one sets off, on the screen, in px. */
    from: (felt: Felt) => { x: number; y: number } | undefined;
    /** It is out of sight. Take it out of `all`. */
    ongone: (felt: Felt) => void;
  } = $props();
  /** No more than this at once, however much everyone likes it. */
  const MOST = 24;
  const link = useLink();

  const goes = (felt: Felt): Attachment<HTMLElement> => (node) => {
    const start = from(felt), stage = node.parentElement!.getBoundingClientRect();
    const x = start ? start.x - stage.x : stage.width / 2, y = start ? start.y - stage.y : stage.height, half = node.offsetWidth / 2;
    /** Never over the side of the screen. */
    const within = (at: number) => Math.min(stage.width - half, Math.max(half, at));
    const one = riser(), still = link.still;
    // Without movement it stands where it would have slowed down, and only comes and goes.
    if (still) for (let i = 0; i < 30; i++) rise(one, 1 / 60, stage.height);
    const place = { x: one.x, y: one.y };
    one.age = 0;
    const draw = () => {
      const { there, sharp } = shareOf(one), at = still ? place : one;
      node.style.translate = `calc(${within(x + at.x).toFixed(1)}px - 50%) calc(${(y + at.y).toFixed(1)}px - 50%)`;
      node.style.scale = still ? '1' : (0.3 + 0.7 * there).toFixed(3);
      node.style.opacity = (there * sharp).toFixed(3);
      blurring(node, outOfFocus(sharp));
    };
    draw();
    return link.run((dt) => {
      const on = rise(one, dt, stage.height);
      draw();
      if (!on) ongone(felt);
      return on;
    }, { places: false });
  };
</script>

<div class="rise" aria-hidden="true" data-lg-ignore>
  {#each all.slice(-MOST) as felt (felt.id)}
    {@const who = felt.from ?? you}
    <span class="one" {@attach goes(felt)}>{#if who}<span class="who"><Media shape="circle" size="fill" art={who.art} name={who.name} /></span>{/if}<span class="sign"><Text role="hero">{felt.sign}</Text></span></span>
  {/each}
</div>

<style>
  .rise { position: absolute; inset: 0; pointer-events: none; }
  .one { position: absolute; top: 0; left: 0; opacity: 0; }
  /* Whoever feels it looks over its shoulder. */
  .who { position: absolute; left: calc(-1 * var(--space-gap)); top: calc(-1 * var(--space-gap)); width: var(--size-control); height: var(--size-control); }
  .sign { position: relative; display: block; }
</style>
