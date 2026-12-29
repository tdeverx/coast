<!-- Concept piece, not in the kit: 6 and 7. What was liked of 2, 3, 4 and 5 in one: one panel, the story with a written line under it, and a small square for each short fact. With `art` it stands on its own artwork beside a still, without it on the quiet fill. -->
<script lang="ts">
  import { Blurred, Icon, Text } from '../../../coastal';
  import type { About } from '../facts';
  let { about, art = '' }: { about: About; art?: string } = $props();
  const of = (label: string) => about.facts.find((one) => one.label === label);
  /** Said once each: what is short stands in a square, the rest is in the line. */
  const squares = $derived(['Match', 'Released', 'Your copy'].flatMap((label) => of(label) ?? []));
  const genre = $derived(of('Genre')), studio = $derived(of('Studio')), language = $derived(of('Language')), match = $derived(of('Match'));
</script>

{#snippet all(values: string[])}{#each values as value, i (value)}{#if i}{i === values.length - 1 ? ' and ' : ', '}{/if}<a href="#go" onclick={(event) => event.preventDefault()}>{value}</a>{/each}{/snippet}

<div class="joined" class:pictured={!!art} data-corner>
  {#if art}<Blurred {art} /><i></i>{/if}
  <div class="in">
    {#if art}<div class="still" data-corner><img data-cover="out" src={art} alt="" /></div>{/if}
    <div class="says">
      <Text as="p" role="title" long={!!art}>{about.story}</Text>
      <div class="known"><Text as="p" long={!!art}>{#if genre}{@render all(genre.values)}, in{:else}In{/if}{' '}<b>{language?.values[0]}</b>.{#if studio}{' '}Made by {@render all(studio.values)}.{/if}{#if match}{' '}A match because <b>you love witches and magic</b>.{/if}</Text></div>
    </div>
    <div class="squares">{#each squares as { icon, label, values } (label)}<div class="square" data-corner><span><Icon name={icon} size="small" /><Text role="small" quiet>{label}</Text></span><Text role="title">{values[0]}</Text></div>{/each}</div>
  </div>
</div>

<style>
  .joined { --corner: var(--radius); --side: var(--size-card); position: relative; overflow: hidden; isolation: isolate; background: var(--fill-quiet); }
  i { position: absolute; inset: 0; background: var(--fill-shade); }
  .in { position: relative; display: flex; flex-wrap: wrap; gap: var(--space-nest); padding: var(--space-nest); }
  /* Concentric: the corner of the panel without the gap between them. */
  .still, .square { --corner: calc(var(--radius) - var(--space-nest)); position: relative; overflow: hidden; }
  .still { flex: 1 1 var(--size-panel); min-height: var(--size-card); }
  .says { flex: 1 1 var(--size-panel); display: flex; flex-direction: column; justify-content: space-between; gap: var(--space-gap); padding: var(--space-gap); }
  .known { color: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  b, a { color: var(--ink); font: inherit; text-decoration: none; }
  a:is(:hover, :focus-visible) { text-decoration: underline; text-decoration-thickness: var(--size-line); text-underline-offset: var(--space-tight); }
  .squares { display: flex; gap: var(--space-nest); }
  .square { --side: var(--size-dial); display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; width: var(--size-dial); aspect-ratio: 1; padding: var(--space-gap); background: var(--fill-quiet); }
  .square span { display: flex; align-items: center; gap: var(--space-tight); }
  /* Beside the still they stand under each other, and together they are as high as it. */
  @media (min-width: 1100px) { .pictured .squares { flex-direction: column; } }
  /* On a phone the three share the line. */
  @media (max-width: 640px) { .squares { flex: 1 1 100%; } .square { flex: 1 1 0; width: 0; padding: var(--space-nest); } }
</style>
