<!-- 26. What you just saw in the middle, and round it everything it leads to, each on a thread that says why: the same world, the same face, the same kind of story, a friend who loved both. -->
<script module lang="ts">
  export const idea = { group: 'Wilder', name: 'Constellation', says: 'What you saw in the middle, and round it everything it leads to, each on a thread that says why.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Swap, Text } from '../../../coastal';
  import { Back, picks, saga, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const round = $derived([
    { name: it.kind === 'episode' ? it.next.name : it.next.title.name, art: it.kind === 'episode' ? it.next.title.wide : it.next.title.tall, why: it.next.why, r: 110 },
    { name: saga[3]!.name, art: saga[3]!.tall, why: 'The same world', r: 64 }, { name: picks[3]!.name, art: picks[3]!.tall, why: 'Also bends time', r: 72 }, { name: shelf[5]!.name, art: shelf[5]!.tall, why: 'Tom Hiddleston is in it', r: 56 },
    { name: picks[0]!.name, art: picks[0]!.tall, why: 'Mira loved both', r: 64 }, { name: shelf[9]!.name, art: shelf[9]!.tall, why: 'The same director', r: 50 }, { name: picks[5]!.name, art: picks[5]!.tall, why: 'People who rate this high go there next', r: 76 }, { name: shelf[30]!.name, art: shelf[30]!.tall, why: 'The opposite, to clear your head', r: 46 },
  ]);
  let w = $state(0), h = $state(0), at = $state(0);
  const cx = $derived(w * 0.5), cy = $derived(h * 0.52);
  const spot = (i: number) => { const a = (i / round.length) * Math.PI * 2 - 0.25, far = i % 2 ? 0.9 : 1; return { x: cx + Math.cos(a) * w * 0.33 * far, y: cy + Math.sin(a) * h * 0.3 * far }; };
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  {#if w}
    <svg aria-hidden="true">{#each round as _, i (i)}{@const { x, y } = spot(i)}<line class:on={i === at} x1={cx} y1={cy} x2={x} y2={y} />{/each}</svg>
    <div class="star middle" style:left="{cx - 90}px" style:top="{cy - 90}px" style:width="180px" style:height="180px"><img src={it.title.tall} alt="" /></div>
    {#each round as { name, art, r }, i (name)}{@const { x, y } = spot(i)}<button type="button" class="star" class:off={i !== at} aria-label={name} style:left="{x - r}px" style:top="{y - r}px" style:width="{2 * r}px" style:height="{2 * r}px" onpointerenter={() => { at = i; }} onfocus={() => { at = i; }} onclick={now.again}><img src={art} alt="" /></button>{/each}
  {/if}
  <div class="head"><Stack gap="nest"><Text quiet>From {it.name}</Text><Swap id={String(at)} what={round[at]!}>{#snippet children(one)}<Stack gap="nest"><Text as="h2" role="hero">{one.name}</Text><Text>{one.why}</Text></Stack>{/snippet}</Swap></Stack></div>
  <div class="foot"><Stack across gap="gap"><Button material="clear" icon="play" label={at ? 'Play' : 'Play now'} onclick={now.again} />{#if !at}<Text quiet counts>{now.starts}</Text>{/if}<Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} /></Stack><Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack></div>
</div>

<style>
  .page { position: absolute; inset: 0; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  line { stroke: var(--fill-ahead); stroke-width: var(--size-line); }
  line.on { stroke: var(--ink); stroke-width: var(--size-thread); }
  .star { position: absolute; padding: 0; border: 0; border-radius: var(--radius-round); overflow: hidden; background: var(--fill-quiet); cursor: pointer; }
  .middle { cursor: auto; outline: var(--size-thread) solid var(--ink); outline-offset: var(--space-tight); }
  .star img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 20%; }
  .off { opacity: var(--opacity-rest); }
  .head { position: absolute; inset: var(--top) auto auto var(--space-edge); max-width: var(--size-panel); }
  .foot { position: absolute; inset: auto var(--space-edge) var(--space-edge); display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
