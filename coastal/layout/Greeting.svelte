<!--
  Someone comes back: who it greets, how long they were away, and a sentence for each thing that happened, with no box round any of it.
  It has a side to itself. It comes slowly, the greeting first and then one sentence after another. The one that is read has all of the ink, and that goes down along with how far they scrolled.
-->
<script lang="ts">
  import Sentence from '../elements/Sentence.svelte';
  import type { Told } from '../elements/sentence';
  import Text from '../elements/Text.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Arrives from './Arrives.svelte';
  let { hello, name, line, label, all }: {
    /** By the time of day, like `Evening`. */
    hello: string;
    name: string;
    /** How long it was. */
    line: string;
    /** What a screen reader calls the sentences together. */
    label: string;
    /** The most pressing first. */
    all: Told[];
  } = $props();
  const { focus } = useMotion();
  // by hand: more letters than this do not fit beside each other at the size of a hero
  const LONG = 9;
  let list = $state<HTMLElement>(), deep = $state(false);
  /** The one that stands where someone reads, and the one that is pointed at or reached with the keyboard, which goes first. */
  let near = $state<string>(), over = $state<string>();
  const read = $derived([over, near].find((id) => all.some((one) => one.id === id)) ?? all[0]?.id);
  $effect(() => {
    void all;
    const column = list?.closest<HTMLElement>('[role="group"]');
    if (!column) return;
    const look = () => {
      const box = column.getBoundingClientRect(), far = column.scrollHeight - column.clientHeight, gone = far > 0 ? column.scrollTop / far : 0;
      // by hand: what is read goes down along with how far they are, so the first and the last sentence both have their turn
      const at = box.top + box.height * (0.25 + 0.55 * gone);
      const away = (node: HTMLElement) => { const { top, height } = node.getBoundingClientRect(); return Math.abs(top + height / 2 - at); };
      near = [...(list?.querySelectorAll<HTMLElement>('[data-told]') ?? [])].toSorted((a, b) => away(a) - away(b))[0]?.dataset.told;
      // by hand: the greeting is about to reach the header by then, so it goes
      deep = column.scrollTop > box.height / 32;
    };
    // The sentences only have their height once they are there.
    const stop = resized(look, list!);
    column.addEventListener('scroll', look, { passive: true });
    return () => { stop(); column.removeEventListener('scroll', look); };
  });
  const points = (id: string) => (node: Element) => pointed(node, (is) => { if (is) over = id; else if (over === id) over = undefined; });
</script>

<Arrives><div class="greeting">
  <div data-arrives><div class="hello" {@attach focus(() => !deep)}><Text as="h2" role={Math.max(hello.length, name.length) > LONG ? 'long' : 'hero'}>{hello},<br />{name}.</Text><Text as="p" role="title">{line}</Text></div></div>
  <ul aria-label={label} bind:this={list}>{#each all as told (told.id)}<li data-arrives data-told={told.id} {@attach points(told.id)} onfocusin={() => { over = told.id; }} onfocusout={() => { over = undefined; }}><Sentence {told} read={read === told.id} /></li>{/each}</ul>
</div></Arrives>

<style>
  .greeting { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); }
  .hello { display: grid; gap: var(--space-gap); opacity: 0; visibility: hidden; }
  ul { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-edge); margin: 0; padding: 0; list-style: none; }
</style>
