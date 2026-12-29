<!-- Concept piece, not in the kit: 5. Everyone who rated one title, each where their stars put them. Whoever is picked says why. -->
<script lang="ts">
  import { Avatar, Icon, Shade, Swap, Text, Title } from '../../../coastal';
  import { pointed } from '../../../coastal/materials/pointed';
  import { starsOf, still, type Review } from '../said';
  let { all, bare = false, onclick }: { all: Review[]; /** On its own page: only the scale, on the page itself. */ bare?: boolean; onclick: () => void } = $props();
  let at = $state(2);
  const one = $derived(all[at]!), title = $derived(all[0]!.title);
  /** Who gave the same stars stands on top of the one before. */
  const up = (i: number) => all.slice(0, i).filter(({ stars }) => stars === all[i]!.stars).length;
</script>

<div class="all" class:bare data-corner={bare ? undefined : ''}>
  {#if !bare}<img src={still(title)} alt="" draggable="false" /><Shade /><Shade edge="bottom" />
  <div class="name"><Title name={title.name} logo={title.logo ?? undefined} as="h3" /></div>{/if}
  <button class="says" type="button" {onclick}><Swap id={one.id} what={one}>{#snippet children(now)}<span class="words"><Text role="title">{now.words ?? `${now.from.name} gave it ${starsOf(now.stars)}`}</Text><Text quiet>{now.words ? `${now.from.name}, ${starsOf(now.stars)}` : 'No words'}</Text></span>{/snippet}</Swap></button>
  <div class="scale" role="group" aria-label="Where everyone landed">
    <span class="line"></span>
    {#each { length: 5 } as _, i (i)}<span class="step" style:--at={i + 1}><Icon name="star" size="small" on={i + 1 <= one.stars} tone={i + 1 <= one.stars ? 'warning' : undefined} /></span>{/each}
    {#each all as { id, from, stars }, i (id)}<button class="face" type="button" style:--at={stars} style:--up={up(i)} aria-label={`${from.name}, ${starsOf(stars)}`} aria-pressed={i === at} onclick={() => (at = i)} {@attach (node) => pointed(node, (is) => { if (is) at = i; })}><Avatar {...from} /></button>{/each}
  </div>
</div>

<style>
  .all { --corner: var(--radius); --side: var(--size-panel); position: relative; height: var(--size-panel); overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .name { position: absolute; left: var(--space-edge); top: var(--space-edge); width: var(--width-name); max-width: 40%; }
  button { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  .says { position: absolute; right: var(--space-edge); top: var(--space-edge); width: min(var(--width-read), 50%); min-height: var(--height-rows); }
  .words { display: grid; gap: var(--space-nest); }
  .scale { position: absolute; inset: auto calc(var(--space-edge) + var(--size-control)) var(--space-edge); height: calc(2 * var(--size-control) + var(--space-nest)); }
  .line { position: absolute; inset: auto 0 calc(var(--size-icon-small) / 2 - 1px); height: var(--size-line); background: var(--fill-ahead); }
  /* From one star at the left to five at the right. */
  .step, .face { position: absolute; left: calc((var(--at) - 1) / 4 * 100%); translate: -50%; }
  .step { bottom: 0; padding-inline: var(--space-tight); }
  .face { --outer-height: var(--size-control); bottom: calc(var(--size-icon-small) + var(--space-nest) + var(--up) * (var(--size-control) + var(--space-tight))); border-radius: 50%; opacity: var(--opacity-shade); transition: opacity var(--motion), translate var(--motion); }
  .face[aria-pressed='true'] { opacity: 1; translate: -50% calc(-1 * var(--space-nest)); }
  .bare { height: calc(var(--height-row) + 3 * var(--size-control) + var(--space-gap)); overflow: visible; }
  .bare .says { inset: 0 auto auto 0; width: min(var(--width-wide), 100%); min-height: var(--height-row); }
  .bare .scale { inset: auto calc(var(--size-control) / 2) 0; }
</style>
