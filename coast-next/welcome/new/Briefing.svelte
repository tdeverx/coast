<!--
  Concept piece, not in the kit: the greeting. Who it greets, how long you were away, and a sentence for each thing, with no box round any of it.
  It has the sidebar to itself, before what the sidebar always shows. The sentence you read has all of the ink, and its picture stands behind the sidebar (`Behind`).
  Each time it opens it is told anew: the greeting first, then the sentences slowly, one after another.
-->
<script lang="ts">
  import { Text } from '../../../coastal';
  import { useNow } from './now.svelte';
  import { people } from '../../hub/people';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { pointed } from '../../../coastal/materials/pointed';
  import { since } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Arrives from './Arrives.svelte';
  import Line from './Line.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const name = $derived(people.find(({ id }) => id === hub.me)!.name), now = useNow();
  const { focus } = useMotion();
  // by hand: more letters than this do not fit beside each other at the size of a hero
  const LONG = 9;
  let list = $state<HTMLElement>();
  /** The one that stands where you read, and the one that is pointed at or reached with the keyboard, which goes first. */
  let near = $state<string>(), over = $state<string>();
  $effect(() => { welcome.read = over ?? near ?? welcome.stories[0]?.id; });
  const lines = () => [...(list?.querySelectorAll<HTMLElement>('[data-story]') ?? [])];
  $effect(() => {
    void welcome.stories;
    const column = list?.closest<HTMLElement>('[role="group"]');
    if (!column) return;
    const read = () => {
      const box = column.getBoundingClientRect(), far = column.scrollHeight - column.clientHeight, gone = far > 0 ? column.scrollTop / far : 0;
      // by hand: you read from the middle down, so the first and the last sentence both have their turn
      const at = box.top + box.height * (0.45 + 0.35 * gone);
      const away = (node: HTMLElement) => { const { top, height } = node.getBoundingClientRect(); return Math.abs(top + height / 2 - at); };
      near = lines().toSorted((a, b) => away(a) - away(b))[0]?.dataset.story;
      // by hand: the greeting is about to reach the header by then, so it goes, and the picture steps back for what comes up
      welcome.deep = column.scrollTop > box.height / 8;
    };
    read();
    column.addEventListener('scroll', read, { passive: true });
    return () => { column.removeEventListener('scroll', read); welcome.deep = false; };
  });
  const points = (id: string) => (node: Element) => pointed(node, (is) => { if (is) over = id; else if (over === id) over = undefined; });
</script>

<Arrives><div class="briefing">
  <div data-arrives><div class="hello" {@attach focus(() => !welcome.deep)}><Text as="h1" role={name.length > LONG ? 'long' : 'hero'}>{now.greeting},<br />{name}.</Text><Text as="p" role="title">{since[welcome.away]}</Text></div></div>
  <div class="lines" role="list" aria-label="While you were away" bind:this={list}>{#each welcome.stories as story (story.id)}<div role="presentation" {@attach points(story.id)} onfocusin={() => { over = story.id; }} onfocusout={() => { over = undefined; }}><Line {story} {welcome} {hub} /></div>{/each}</div>
</div></Arrives>

<style>
  .briefing { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  /* The picture is seen first, and the greeting stands on the foot of it. */
  .hello { display: grid; gap: var(--space-gap); padding-block-start: var(--size-dial); opacity: 0; visibility: hidden; }
  .lines { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-edge); }
</style>
