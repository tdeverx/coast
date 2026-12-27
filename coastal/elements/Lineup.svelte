<!--
  Everyone next to each other with their name, for a screen that asks who you are. One row that never wraps: with more than fit it scrolls.
  Whoever is asked for something goes to the middle, and the others step out of the way until that is done.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { useWhole } from '../materials/whole.svelte';
  import type { Person } from './Faces.svelte';
  import Icon from './Icon.svelte';
  import Media from './Media.svelte';
  import Text from './Text.svelte';
  let { people, label, asks, columns = false, onlook, onpick }: {
    /** In an order that never changes, so everyone is always in the same place. */
    people: Person[];
    /** What a screen reader calls them together. */
    label: string;
    /** The id of the one who has to say something first, like a PIN. */
    asks?: string;
    /** Three beside each other and the rest under them, for a side. Then nobody moves, and whoever is asked is tinted. */
    columns?: boolean;
    /** Someone points at one, or got there with the keyboard. */
    onlook?: (id: string) => void;
    onpick: (id: string) => void;
  } = $props();
  const { focus, follow } = useMotion();
  const each = $derived(new Map(people.map(({ id }) => [id, { answer: useAnswer(() => true, () => columns && asks === id), lifts: useWhole(() => true) }])));
  let row = $state<HTMLElement>(), far = $state(0);
  // Where the middle is from there, asked before it sets off.
  $effect.pre(() => {
    const id = asks;
    untrack(() => {
      const node = id === undefined || columns ? undefined : row?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
      far = node && row ? row.scrollLeft + row.clientWidth / 2 - node.offsetLeft - node.offsetWidth / 2 : 0;
    });
  });
  const looks = (id: string): Attachment<HTMLElement> => (node) => pointed(node, (is) => { if (is) onlook?.(id); });
</script>

<div class="lineup" class:columns class:asking={!!asks && !columns} role="group" aria-label={label} bind:this={row}>
  {#each people as { id, name, face, lock } (id)}
    {@const { answer, lifts } = each.get(id)!}
    <div class="one" data-id={id} inert={!columns && !!asks && asks !== id} {@attach focus(() => columns || !asks || asks === id)} {@attach follow('--to', () => (asks === id ? far : 0), 'push')}>
      <button type="button" aria-label={lock ? `${name}, asks for a PIN` : name} aria-pressed={asks === id} {@attach answer.watch} {@attach looks(id)} onfocus={() => onlook?.(id)} onclick={() => onpick(id)}>
        <span class="face" {@attach lifts}><Media art={face} {name} shape="circle" size="fill" /><i data-tint data-answer={answer.steps || undefined}></i></span>
        <span class="name"><Text>{name}</Text>{#if lock}<Icon name="key" size="small" />{/if}</span>
      </button>
    </div>
  {/each}
</div>

<style>
  /* From edge to edge of the screen, out of the space a dock keeps there. Room round it for a face that lifts, which scrolling would cut off. */
  .lineup { position: relative; display: flex; justify-content: safe center; gap: var(--space-edge); width: 100vw; margin: calc(-1 * var(--space-gap)) calc(-1 * var(--space-edge)); padding-block: var(--space-gap); overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; pointer-events: auto; }
  .lineup:not(.columns)::before, .lineup:not(.columns)::after { content: ''; flex: none; }
  .asking { overflow: visible; }
  /* by hand: on a small screen three and a half with the gaps between them, so it shows that there are more */
  .one { --to: 0px; flex: none; width: min(var(--size-dial), (100vw - 4 * var(--space-edge)) / 3.5); translate: var(--to); opacity: 0; visibility: hidden; }
  .columns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-gap); overflow: visible; width: auto; margin: 0; padding-block: 0; }
  .columns > .one { width: auto; }
  button { display: grid; justify-items: center; gap: var(--space-nest); width: 100%; margin: 0; padding: 0; border: 0; --corner: var(--radius); border-radius: var(--corner); background: none; color: inherit; font: inherit; cursor: pointer; }
  .face { position: relative; display: block; width: 100%; aspect-ratio: var(--shape-square); }
  i { position: absolute; inset: 0; border-radius: var(--radius-round); pointer-events: none; }
  .name { display: flex; align-items: center; gap: var(--space-nest); }
</style>
