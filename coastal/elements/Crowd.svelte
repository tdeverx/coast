<!--
  Everyone in something together, as circles that gather in the middle and make room for each other: big for a few, smaller for many.
  Whoever comes grows in between the others, and whoever goes leaves their place to them.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import Avatar from './Avatar.svelte';
  import { Gathering, nearer, sizeOf } from './crowd';
  import { moves } from '../tokens/hands';
  import type { Face } from './note';
  import Text from './Text.svelte';
  type One = Face & {
    /** A word under the name, like who the host is. */
    line?: string;
    /** How near they are to you, from 0 to 1, like how much your taste is alike: the nearer, the bigger. Leave it out for yourself. */
    near?: number;
    /** An emoji on their picture, for what they feel right now. */
    sign?: string;
    /** Where pressing them takes you. */
    open?: () => void;
  };
  let { people, label }: {
    /** Who they are, each with a name of their own. */
    people: One[];
    /** What a screen reader calls them together. */
    label: string;
  } = $props();
  const link = useLink(), all = new Gathering(), nodes = new Map<string, HTMLElement>(), whole = new Map<string, number>();
  let box = $state<HTMLElement>(), room = $state.raw({ wide: 0, high: 0, name: 0, gap: 0 }), stop = () => {};
  /** Those who are there, and those on their way out. */
  let shown = $state.raw<(One & { leaves?: boolean })[]>(untrack(() => people));
  $effect.pre(() => { const now = people; untrack(() => { shown = [...now, ...shown.filter(({ name }) => !now.some((one) => one.name === name)).map((one) => ({ ...one, leaves: true }))]; }); });

  const measure: Attachment<HTMLElement> = (node) => resized(() => {
    const token = (name: string) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;
    const name = Math.max(0, ...[...node.querySelectorAll<HTMLElement>('.name')].map((one) => one.offsetHeight)) + token('--space-tight');
    room = { wide: node.clientWidth, high: node.clientHeight, name, gap: token('--space-nest') };
  }, node);
  function paint() {
    for (const { id, x, y, size } of all.balls) {
      const node = nodes.get(id);
      if (!node) continue;
      node.style.width = node.style.height = `${(size * 2).toFixed(2)}px`;
      // What stands under them comes and goes with them.
      node.style.opacity = Math.min(1, size / (whole.get(id) || 1)).toFixed(4);
      node.style.translate = `${(x - size).toFixed(2)}px ${(y - size).toFixed(2)}px`;
    }
  }
  function go() {
    stop();
    if (link.still) all.settle();
    stop = link.run((dt) => {
      const on = all.step(dt);
      paint();
      const out = shown.filter(({ name, leaves }) => leaves && (all.balls.find(({ id }) => id === name)?.size ?? 0) < 1);
      if (out.length) shown = shown.filter((one) => !out.includes(one));
      return on;
    });
  }
  $effect(() => {
    const many = shown.filter(({ leaves }) => !leaves).length, now = room;
    if (!now.high) return;
    const bodies = shown.map(({ name, near, leaves }) => {
      const r = leaves ? 0 : now.high * sizeOf(many) * nearer(near), node = nodes.get(name);
      // A little wider than the face, and what is longer than that is cut off, or a long name would push everyone else out of the way.
      if (r) node?.style.setProperty('--most', `${(2 * (r + now.gap)).toFixed(2)}px`);
      return { id: name, r, w: node?.querySelector<HTMLElement>('.name')?.offsetWidth };
    });
    for (const { id, r } of bodies) if (r) whole.set(id, r);
    untrack(() => { all.set(bodies, now); paint(); go(); });
  });
  $effect(() => () => stop());

  // A mouse can take one along, and it goes back between the others. A finger is there to scroll.
  let start: { id: string; x: number; y: number } | undefined, taken = false;
  const at = (event: PointerEvent) => { const { x, y } = box!.getBoundingClientRect(); return [event.clientX - x, event.clientY - y] as const; };
  function down(event: PointerEvent, id: string) { taken = false; if (event.pointerType === 'mouse' && !event.button) start = { id, x: event.clientX, y: event.clientY }; }
  function move(event: PointerEvent) {
    if (!start || (!taken && Math.hypot(event.clientX - start.x, event.clientY - start.y) < moves.drags)) return;
    if (!taken) (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    taken = true;
    all.hold(start.id, ...at(event)); go();
  }
  function up() { if (taken) { all.drop(); go(); } start = undefined; }
  const keep = (name: string): Attachment<HTMLElement> => (node) => { nodes.set(name, node); paint(); return () => { nodes.delete(name); }; };
  const answers = new Map<string, ReturnType<typeof useAnswer>>();
  const answerOf = (name: string) => { let one = answers.get(name); if (!one) answers.set(name, (one = useAnswer(() => !!shown.find((who) => who.name === name)?.open, () => false))); return one; };
</script>

{#snippet inside(one: One, steps: number)}
  <Avatar name={one.name} art={one.art} status={one.status} size="fill" />
  {#if one.open}<i data-tint data-answer={steps}></i>{/if}
  <span class="sign"><Swap fit={false} what={one.sign}>{#snippet children(sign)}<Text role="title">{sign}</Text>{/snippet}</Swap></span>
  <span class="name"><Text lines={1}>{one.name}</Text>{#if one.line}<Text role="small" quiet lines={1}>{one.line}</Text>{/if}</span>
{/snippet}

<!-- by hand: where the circles are at their smallest, see sizeOf -->
<div class="crowd" class:many={people.length > 6} role="list" aria-label={label} data-arrives bind:this={box} {@attach measure}>
  {#each shown as one (one.name)}
    <div class="one" role="listitem" inert={one.leaves} {@attach keep(one.name)}>
      {#if one.open}{@const answer = answerOf(one.name)}<button type="button" aria-label={[one.name, one.line].filter(Boolean).join(', ')} data-ink={inkOf(answer.steps)} {@attach answer.watch} onclick={() => { if (taken) taken = false; else one.open?.(); }} onpointerdown={(event) => down(event, one.name)} onpointermove={move} onpointerup={up} onpointercancel={up}>{@render inside(one, answer.steps)}</button>
      {:else}{@render inside(one, 0)}{/if}
    </div>
  {/each}
</div>

<style>
  .crowd { position: relative; height: calc(var(--size-panel) - var(--size-control)); }
  .many { height: calc(var(--size-panel) + 2 * var(--size-control)); }
  .one { --most: none; position: absolute; top: 0; left: 0; width: 0; height: 0; }
  button { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; border-radius: var(--radius-round); background: none; color: inherit; cursor: pointer; user-select: none; -webkit-user-select: none; }
  i { position: absolute; inset: 0; border-radius: var(--radius-round); pointer-events: none; }
  .name { position: absolute; top: calc(100% + var(--space-tight)); left: calc(100% / 2); display: grid; justify-items: center; width: max-content; max-width: var(--most); translate: calc(-100% / 2); }
  .sign { position: absolute; top: 0; right: 0; width: max-content; pointer-events: none; }
</style>
