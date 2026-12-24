<!--
  Says one thing at the foot of the screen, with no box, like a subtitle. The rest waits its turn.
  It is only the words. The blur they stand on is an `Edge` in the blur layer, so the player and the hub stay clear.
-->
<script lang="ts">
  import Note from '../elements/Note.svelte';
  import { saying, type NoteContent } from '../elements/note';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Swap from '../materials/Swap.svelte';
  import Dock from './Dock.svelte';

  let { notes, above = false, aside = false, onleave, saying: said = $bindable(), stands = $bindable(0) }: {
    /** Everything there is to say, the newest first. */
    notes: NoteContent[];
    /** Leaves the strip along the bottom free, for the player. */
    above?: boolean;
    /** Leaves the right side free while it is open. Where that leaves no room at all, it waits. */
    aside?: boolean;
    /** This one has been said, or was sent away. Take it out of `notes`. */
    onleave: (note: NoteContent) => void;
    /** The one on screen right now, to pass on to the `Edge` it stands on. */
    saying?: NoteContent;
    /** How high it is, in px, to pass on as well. */
    stands?: number;
  } = $props();
  const { slide, pull } = useMotion();
  let room = $state<number>(), pin = $state<string>(), hidden = $state(false);
  // A newer one waits for as long as you are on the one that is there.
  const front = $derived(room === 0 ? undefined : (notes.find((note) => note.id === pin) ?? notes[0]));
  const key = $derived(front && saying(front)), stays = $derived(front?.stays), held = $derived(pin !== undefined || hidden);
  const leave = () => { const note = front; pin = undefined; if (note) onleave(note); };

  /** Only the one that is there counts, not the one that is leaving. */
  const measure = (here: () => boolean) => (node: HTMLElement) => {
    if (!here()) return;
    const watch = new ResizeObserver(() => (stands = node.offsetHeight));
    watch.observe(node);
    return () => watch.disconnect();
  };

  $effect(() => { said = front; });
  $effect(() => {
    if (!key || held || !stays) return;
    const wait = setTimeout(leave, stays * 1000);
    return () => clearTimeout(wait);
  });
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') leave(); }} />
<svelte:document onvisibilitychange={() => (hidden = document.hidden)} />

<Plane>
  <Dock at="bottom" wide {above}>
    <div class="room" class:aside role="status" bind:clientWidth={room} {@attach slide(() => !aside, 'push')}>
      <Swap id={key} what={front}>
        {#snippet children(note, here)}
          <!-- svelte-ignore a11y_no_static_element_interactions (what can be pressed is the note in it) -->
          <div class="place"><div class="words" {@attach measure(() => here)} {@attach pull(() => here, leave)}
            onpointerenter={(event) => { if (event.pointerType === 'mouse') pin = note.id; }} onpointerleave={() => (pin = undefined)}
            onfocusin={(event) => { if ((event.target as Element).matches(':focus-visible')) pin = note.id; }} onfocusout={() => (pin = undefined)}
          ><Note {note} loud material="glass" more={notes.length - 1} /></div></div>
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
  .words { min-width: 0; pointer-events: auto; touch-action: none; user-select: none; }
</style>
