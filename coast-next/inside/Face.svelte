<!-- One part as a large card: its picture, running out into its own colour, and under it what it is about and what you can do. The size comes from what it stands in, as `--wide` and `--high`. A concept: the kit has no card with a story on it yet. -->
<script lang="ts">
  import { Text, Title } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import Does from './Does.svelte';
  import Picture from './Picture.svelte';
  import { factsOf, mine, placeWords, stateWords, storyOf, type Inside, type Place } from './data.svelte';
  let { inside, place, near = true, onseen }: { inside: Inside; place: Place; /** It is the one in front, so it can be used. */ near?: boolean; onseen?: () => void } = $props();
  const { focus } = useMotion(), part = $derived(place.part), story = $derived(storyOf(inside, part)), sealed = $derived(mine.sealed(inside, part));
</script>

<article class="face" data-corner data-shape={inside.shape} style:--ground={part.tint ?? inside.tint} aria-label="{placeWords(inside, place)}: {part.name}" inert={!near}>
  <div class="still"><Picture {inside} {part} top={inside.shape !== 'wide'} /></div>
  <div class="words">
    <Text as="p" quiet counts>{placeWords(inside, place)}</Text>
    <Title name={part.name} as="h2" />
    {#if story}<Text as="p" role="read" lines={3}>{story}</Text>{:else if inside.kind === 'show' || inside.kind === 'collection'}<Text as="p" role="read" quiet>{sealed && part.story ? 'Its story stays hidden until you have seen it.' : 'Nobody has written down what this one is about yet.'}</Text>{/if}
    <div class="facts">{#each [stateWords(inside, part), ...factsOf(part)] as fact}<Text quiet counts>{fact}</Text>{/each}</div>
    <div class="does" {@attach focus(() => near)}><Does {inside} {part} {onseen} /></div>
  </div>
</article>

<style>
  .face { --corner: var(--radius); --side: var(--wide); --still: calc(var(--wide) / (16 / 9)); position: relative; width: var(--wide); height: var(--high); overflow: hidden; background: color-mix(in srgb, var(--ground, var(--canvas)) var(--opacity-off), var(--canvas)); }
  .face[data-shape='square'] { --still: min(var(--wide), calc(var(--high) * 0.62)); } /* by hand: so much of a card is picture */
  .face[data-shape='poster'] { --still: calc(var(--high) * 0.62); } /* by hand: the same */
  .still { position: absolute; inset: 0 0 auto; height: var(--still); mask-image: linear-gradient(black 62%, transparent); } /* by hand: it is whole where faces are, and gone where the words begin */
  .words { position: absolute; inset: auto 0 0; display: grid; gap: var(--space-nest); padding: var(--space-edge); }
  .facts { display: flex; flex-wrap: wrap; gap: 0 var(--space-gap); }
  .does { margin-block-start: var(--space-nest); min-height: var(--size-control); opacity: 0; visibility: hidden; }
</style>
