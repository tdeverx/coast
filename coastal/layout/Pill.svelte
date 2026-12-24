<!--
  The living corner at the top right. At rest it is one button, as big as what is in it. What there is to say pulls away
  from it as glass of its own, grows to fit, and flows back in when it is done. So does anything else that belongs to it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../elements/Icon.svelte';
  import Media from '../elements/Media.svelte';
  import Note from '../elements/Note.svelte';
  import { saying, type NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';

  let { notes = [], onleave, label, pressed, onclick, shown = true, width = $bindable(0), reach = $bindable(0), beside, children: rest }: {
    /** Everything there is to say, the newest first. One is said, the next waits in a drop beside it. */
    notes?: NoteContent[];
    /** This one has been said, or was sent away. Take it out of `notes`. */
    onleave?: (note: NoteContent) => void;
    /** What the button does, for a screen reader. */
    label: string;
    /** Whether what it opens is open. */
    pressed?: boolean;
    onclick: (event: MouseEvent) => void;
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    /** How wide it is at rest, in px, to pass on to the `Bar` as `leave`. */
    width?: number;
    /** How wide it is together with what is `beside` it, in px, for what stands left of both. */
    reach?: number;
    /** What pulls away from it to its left: glass surfaces with `connected`, like the buttons of the side it opens. */
    beside?: Snippet;
    /** What is in it at rest. It glides along when that changes size. */
    children: Snippet;
  } = $props();
  const { fade, pull } = useMotion();
  const said = useSaying(() => notes, () => shown, (note) => onleave?.(note));
  const next = $derived(said.others[0]);
  // The drop and the note keep what they said while they flow back.
  let drop = $state.raw<NoteContent>(), tall = $state(false), under = $state(false);
  $effect.pre(() => { if (next) drop = next; });

  /** Without room for a note on the left, it comes out below, and only counts what waits. */
  const room = (node: HTMLElement) => {
    const watch = new ResizeObserver(() => { under = node.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')) + width; });
    watch.observe(node);
    return () => watch.disconnect();
  };
  /** From the first of what is beside it up to its own far side. Their places are kept, connected or not. */
  const reaching = (node: HTMLElement) => {
    const first = () => (beside && node.parentElement!.children[2] as HTMLElement) || node;
    const watch = new ResizeObserver(() => { reach = node.offsetLeft + node.offsetWidth - first().offsetLeft; });
    watch.observe(node);
    watch.observe(first());
    return () => watch.disconnect();
  };
  /** Too much for one line of controls, and it is a box instead of a capsule. */
  const measure = (here: () => boolean) => (node: HTMLElement) => {
    if (!here()) return;
    const watch = new ResizeObserver(() => { tall = node.offsetHeight > parseFloat(getComputedStyle(node).getPropertyValue('--size-control')); });
    watch.observe(node);
    return () => watch.disconnect();
  };
</script>

<div class="pill" class:under inert={!shown} {@attach room} {@attach fade(() => shown)}>
  <Group at="top">
    <Surface material="glass" shape="circle" nest connected={!next || !said.front || under} label={drop && `Next, ${drop.title}`} onclick={() => next && said.pick(next)}>
      <Swap id={drop && saying(drop)} what={drop}>
        {#snippet children(note)}{@const art = note.faces?.[0]?.art ?? note.art}{#if art || note.faces?.[0]}<Media size="control" shape="circle" {art} name="" />{:else if note.icon}<Icon name={note.icon} />{/if}{/snippet}
      </Swap>
    </Surface>
    <Surface material="glass" size={tall ? 'panel' : 'row'} shape={tall ? 'corner' : 'round'} nest interactive connected={!said.front}>
      <div class="said" role="status" {@attach said.hold}>
        <Swap id={said.key} what={said.front} fit>
          {#snippet children(note, here)}<div class="words" {@attach measure(() => here)} {@attach pull(() => here, said.leave, 'up')}><Note {note} more={under ? said.others.length : 0} /></div>{/snippet}
        </Swap>
      </div>
    </Surface>
    {@render beside?.()}
    <div class="rest" bind:offsetWidth={width} {@attach reaching}><Surface material="glass" shape="round" nest {label} {pressed} {onclick}><Swap id="rest" what={true} fit>{#snippet children()}<span class="line" data-ends>{@render rest()}</span>{/snippet}</Swap></Surface></div>
  </Group>
</div>

<style>
  .pill {
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    justify-content: flex-end;
    padding: var(--space-edge);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .said { --most: calc(var(--size-panel) - 2 * var(--space-nest)); touch-action: none; }
  /* The whole width of a small screen, below what is there. */
  .under .said { --most: min(var(--size-panel), calc(100vw - 2 * var(--space-edge) - 2 * var(--space-nest))); }
  .under :global([data-lg-piece]:has(.said)) { position: absolute; top: calc(100% + var(--space-nest)); right: 0; width: max-content; }
  .words { max-width: var(--most); }
  .rest { flex: none; }
  .line { display: flex; align-items: center; gap: var(--space-nest); }
</style>
