<!-- 8. The season as bars of your stars, each in the picture of its episode. The one you just saw is empty: press into it as high as it was good. The next one stands right beside it. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'The season so far', says: 'Your stars as bars, each in its episode’s picture. Press into the empty one as high as it was good.' };
</script>
<script lang="ts">
  import { Button, Stack, Text } from '../../../coastal';
  import { Back, SEEN, episodes, given, saga, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  /** An episode of the season, or a movie of the collection. */
  const parts = $derived(it.kind === 'episode' ? episodes.slice(0, 6).map(({ name, number, art }) => ({ name, short: `Episode ${number}`, art })) : saga.map(({ name, year, wide }) => ({ name: name.replace('Avengers: ', ''), short: String(year), art: wide })));
  const at = $derived(it.kind === 'episode' ? SEEN - 1 : 1), stars = $derived(it.kind === 'episode' ? given : [4.5]);
  let trying = $state(0);
  const read = (event: PointerEvent) => { const { top, height } = (event.currentTarget as HTMLElement).getBoundingClientRect(); return Math.min(5, Math.max(0.5, Math.round((1 - (event.clientY - top) / height) * 10) / 2)); };
</script>

<Back art={it.next.art} dark />
<div class="page">
  <Stack gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, season 1` : 'The Avengers, in order'}</Text><Text as="h2" role="hero">{now.stars ? `${now.stars} stars for ${it.name}` : `And ${it.name}?`}</Text></Stack>
  <div class="bars">
    {#each parts as { name, short, art }, i (name)}
      <div class="part">
        <div class="well">
          {#if i < at}<div class="bar" data-corner style:height="{(stars[i]! / 5) * 100}%"><img src={art} alt="" /></div>
          {:else if i === at}
            <!-- svelte-ignore a11y_no_static_element_interactions (the stars in the menu of the title do the same for a keyboard) -->
            <div class="own" data-corner onpointermove={(event) => { trying = read(event); }} onpointerleave={() => { trying = 0; }} onpointerdown={(event) => { now.stars = read(event); }}><div class="bar" class:tries={trying && trying !== now.stars} data-corner style:height="{((trying || now.stars) / 5) * 100}%"><img src={art} alt="" /></div></div>
          {:else}<div class="later" data-corner></div>{/if}
        </div>
        <Stack gap="tight"><Text lines={1} quiet={i > at}>{name}</Text><Text role="small" quiet counts>{i < at ? `${stars[i]} stars` : i === at ? (trying || now.stars ? `${trying || now.stars} stars` : 'Yours to give') : short}</Text></Stack>
        {#if i === at + 1}<div class="go"><Button material="clear" icon="play" label="Play now" onclick={now.again} /><Text role="small" quiet counts>{now.starts}</Text></div>{/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--space-section); }
  .bars { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--space-gap); min-height: 0; }
  .part { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-nest); min-height: 0; }
  .well { position: relative; display: flex; align-items: end; min-height: 0; }
  .bar, .own, .later { --corner: var(--radius); --side: var(--size-card); position: relative; width: 100%; overflow: hidden; }
  .bar img { position: absolute; inset: auto 0 0; width: 100%; height: calc(100svh * 0.6); object-fit: cover; }
  .own { display: flex; align-items: end; height: 100%; outline: var(--size-line) dashed var(--fill-ahead); outline-offset: calc(-1 * var(--size-line)); cursor: ns-resize; touch-action: none; }
  .tries { opacity: var(--opacity-rest); }
  .later { height: calc(100% * 0.22); background: var(--fill-quiet); }
  .go { position: absolute; inset: auto 0 calc(100% * 0.3); display: grid; justify-items: center; gap: var(--space-nest); }
</style>
