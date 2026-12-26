<!--
  Themes to pick from, each as a few small pieces really made of it, on one picture for all of them.
  At the top left is the primary material, at the top right what comes up under a finger, and the name stands on the secondary.
-->
<script lang="ts" generics="T extends { id: string; name: string; theme: Theme }">
  import type { Snippet } from 'svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import type { Theme } from '../materials/theme';
  import { screen } from '../tokens/screen';
  import Icon from './Icon.svelte';
  import Options from './Options.svelte';
  import Sample from './Sample.svelte';
  import Text from './Text.svelte';
  let { label, themes, value, art, shape = 'wide', as = 'side', menu, onpick, add, onadd }: {
    /** For a screen reader. */
    label: string;
    /** Each with an `id`, a `name` and its `theme`. */
    themes: T[];
    /** The `id` of the one in use. */
    value?: string;
    /** What the pieces stand on, the same for all, so only the materials differ. */
    art: string;
    /** Each one as wide as a still, or square. */
    shape?: 'wide' | 'square';
    /** Two beside each other in a side, larger and as many as fit on a page, or in the row of a `Section`. */
    as?: 'side' | 'page' | 'row';
    /** `Cell`s behind a right click or a long press on one. */
    menu?: Snippet<[theme: T]>;
    onpick: (theme: T) => void;
    /** What the place for one more says. */
    add?: string;
    onadd?: () => void;
  } = $props();
  const { arrive } = useMotion(), answer = useAnswer(() => true, () => false);
  let there = false;
  $effect(() => { there = true; });
</script>

<div class="themes" data-as={as} data-shape={shape} role="radiogroup" aria-label={label}>
  {#each themes as one (one.id)}
    <div class="slot" {@attach arrive(() => there)}>
      {#snippet sample()}<Sample {shape} large={as === 'page' && !screen.phone} name={one.name} theme={one.theme} {art} on={one.id === value} onpick={() => onpick(one)} />{/snippet}
      {#if menu}<Options label={one.name}>{#snippet menu()}{@render theirs(one)}{/snippet}{@render sample()}</Options>{:else}{@render sample()}{/if}
    </div>
  {/each}
  {#if onadd}<button class="slot add" data-corner data-answer={answer.steps || undefined} type="button" onclick={onadd} {@attach answer.watch}><span class="says" data-ink={inkOf(answer.steps)}><Icon name="plus" /><Text role="small">{add}</Text></span></button>{/if}
</div>
{#snippet theirs(one: T)}{@render menu?.(one)}{/snippet}

<style>
  .themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-nest); }
  /* by hand: four beside each other on a wide page, and two on a phone */
  [data-as='page'] { grid-template-columns: repeat(auto-fill, minmax(min((100% - var(--space-gap)) / 2, var(--size-panel) * 3 / 4), 1fr)); gap: var(--space-gap); }
  /* The row of the `Section` it stands in is its row. */
  [data-as='row'] { display: contents; }
  [data-as='row'] > .slot { flex: none; width: var(--width-half); scroll-snap-align: start; }
  .add { --corner: var(--radius); --side: var(--width-half); display: grid; place-items: center; box-sizing: border-box; aspect-ratio: var(--shape-wide); padding: 0; border: 0; background: var(--fill-quiet); color: var(--ink); font: inherit; cursor: pointer; pointer-events: auto; }
  [data-shape='square'] .add { aspect-ratio: var(--shape-square); }
  .says { display: grid; justify-items: center; gap: var(--space-tight); }
</style>
