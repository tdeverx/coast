<!-- 21. Everything Coast would pick for you at once, as a wall that fills the screen. The better it fits, the larger it is. Point at one and the foot says what it is and why. -->
<script module lang="ts">
  export const idea = { group: 'A feed', name: 'The wall', says: 'Everything Coast would pick, at once. The better it fits the larger it is. Point at one to hear why.' };
</script>
<script lang="ts">
  import { Button, Rating, Shade, Stack, Swap, Text } from '../../../coastal';
  import { shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const wall = $derived([{ id: 'next', name: it.kind === 'episode' ? it.next.name : it.next.title.name, tall: it.next.title.tall, match: 100, why: it.next.why }, ...shelf]);
  let at = $state('next');
  const one = $derived(wall.find(({ id }) => id === at)!);
</script>

<div class="wall">{#each wall as { id, name, tall, match } (id)}<button type="button" class:big={match > 88} class:most={id === 'next'} class:off={at !== id} data-corner aria-label={name} onpointerenter={() => { at = id; }} onfocus={() => { at = id; }} onclick={now.again}><img src={tall} alt="" /></button>{/each}</div>
<div class="shade"><Shade edge="bottom" solid /></div>
<div class="foot">
  <Swap id={one.id} what={one}>{#snippet children(one)}<Stack gap="nest"><Text quiet counts>{one.id === 'next' ? now.starts : `${one.match}% match`}</Text><Text as="h2" role="hero">{one.name}</Text><Text quiet>{one.why}</Text></Stack>{/snippet}</Swap>
  <Stack across gap="gap"><Button material="clear" icon="play" label={at === 'next' ? 'Play now' : 'Play'} onclick={now.again} /><Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} /><Button bare material="none" icon="thumbsDown" label="Not for me" onclick={() => {}} /><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack>
</div>

<style>
  .wall { position: absolute; inset: calc(-1 * var(--space-section)) calc(-1 * var(--space-section)) 0; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-auto-flow: dense; align-content: start; gap: var(--space-nest); rotate: -4deg; scale: 1.08; }
  button { --corner: var(--radius); --side: var(--size-card); position: relative; aspect-ratio: var(--shape-poster); padding: 0; border: 0; overflow: hidden; background: var(--fill-quiet); cursor: pointer; }
  .big { grid-column: span 2; grid-row: span 2; }
  .most { grid-column: 5 / span 3; grid-row: 2 / span 3; }
  .off { opacity: var(--opacity-rest); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .shade { position: absolute; inset: calc(100% * 0.45) 0 0; pointer-events: none; }
  .foot { position: absolute; inset: auto var(--space-edge) var(--space-edge); display: grid; gap: var(--space-gap); pointer-events: none; }
  .foot :global(button), .foot :global([role='slider']), .foot :global([role='radiogroup']) { pointer-events: auto; }
</style>
