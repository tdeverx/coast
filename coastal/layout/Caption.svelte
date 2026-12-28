<!--
  Says one thing at the foot of the screen, with no box, like a subtitle. The rest waits its turn.
  It is only the words. The blur they stand on is an `Edge` in the blur layer, so the player and the hub stay clear.
-->
<script lang="ts">
  import Note from '../elements/Note.svelte';
  import type { NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Swap from '../materials/Swap.svelte';
  import Dock from './Dock.svelte';
  import { resized } from '../materials/resized';

  let { notes, above = false, aside = false, waits = false, onleave, saying = $bindable(), stands = $bindable(0) }: {
    /** Everything there is to say, the newest first. */
    notes: NoteContent[];
    /** Leaves the strip along the bottom free, for the player. Or this much of it, in px, like what the controls of a `FullPlayer` take. */
    above?: boolean | number;
    /** Leaves the right side free while it is open. Where that leaves no room at all, it waits. */
    aside?: boolean;
    /** Something else stands in its place for a moment, like the time over the line of a player (`shows` of its `Hands`). It says nothing until that is gone. */
    waits?: boolean;
    /** This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `notes`. */
    onleave: (note: NoteContent, sent: boolean) => void;
    /** The one on screen right now, to pass on to the `Edge` it stands on. */
    saying?: NoteContent;
    /** How high it is, in px, to pass on as well. */
    stands?: number;
  } = $props();
  const { slide, pull } = useMotion();
  let room = $state<number>();
  const said = useSaying(() => notes, () => room !== 0 && !waits, (note, sent) => onleave(note, sent));
  /** Only the one that is there counts, not the one that is leaving. */
  const measure = (here: () => boolean) => (node: HTMLElement) => {
    if (!here()) return;
    return resized(() => (stands = node.offsetHeight), node);
  };
  $effect(() => { saying = said.front; });
</script>

<Plane>
  <Dock at="bottom" wide {above}>
    <div class="room" class:aside role="status" bind:clientWidth={room} {@attach slide(() => !aside, 'push')}>
      <!-- The one that leaves keeps the count it had, so it stands still. -->
      <Swap id={said.key} what={said.front && { note: said.front, more: said.others.length }}>
        {#snippet children({ note, more }, here)}
          <div class="place"><div class="words" {@attach said.hold} {@attach measure(() => here)} {@attach pull(() => here, said.leave)}><Note note={said.timed(note)} loud {more} /></div></div>
        {/snippet}
      </Swap>
    </div>
  </Dock>
</Plane>

<style>
  /* Halfway between the edge and the side, for when that is open. */
  .room { --beside: calc(var(--width-side) - var(--space-edge)); translate: calc(var(--beside) / -2); margin-inline: auto; }
  .aside { max-width: calc(100% - var(--beside)); }
  .place { display: grid; grid-template-columns: fit-content(100%); justify-content: center; align-items: end; height: 100%; }
  .words { min-width: 0; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; }
</style>
