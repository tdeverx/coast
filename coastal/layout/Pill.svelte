<!--
  The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it
  turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner.
  What else belongs to it pulls away from it as glass of its own, and flows back in when it is done.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from '../elements/Icon.svelte';
  import Media from '../elements/Media.svelte';
  import Note from '../elements/Note.svelte';
  import type { NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useCorner } from './corner';

  let { notes = [], onleave, label, pressed, onclick, shown = true, width = $bindable(0), reach = $bindable(0), over = $bindable(false), beside, children: rest }: {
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
    /** On a small screen, saying something takes the whole width: let what else is up there step aside. */
    over?: boolean;
    /** What pulls away from it to its left: glass surfaces with `connected`, like the buttons of the side it opens. */
    beside?: Snippet;
    /** What is in it at rest, only to look at: the pill itself is the button. */
    children: Snippet;
  } = $props();
  const { fade, pull, follow } = useMotion();
  // In a `Player` it stands in that one's corner. It stays itself, and only tells how much room it takes.
  const corner = useCorner();
  // While what it opens is open it is the way to close that, so what there is to say waits.
  const said = useSaying(() => notes, () => shown && !pressed, (note) => onleave?.(note));
  const next = $derived(said.front && said.others[0]);
  // The drop keeps what it was while it flows back.
  let drop = $state.raw<NoteContent>(), taken = $state(false), typed = false, small = $state(false), wide = $state(0), apart = $state<number>(), body = $state<HTMLElement>();
  $effect.pre(() => { if (next) drop = next; });
  // Until it is small again, not only until there is nothing to say.
  $effect(() => { over = small && (!!said.front || wide > width + 1); });
  $effect(() => corner?.tell({ width, saying: !!said.front || wide > width + 1 }));
  /** Pressed, the drop flows in and out again, and meanwhile the two change what they say. All of it in unison. */
  const take = (event: MouseEvent) => {
    if (!next || taken) return;
    taken = true; typed = event.detail === 0;
    said.pick(next);
  };
  const joined = () => {
    if (!taken) return;
    taken = false;
    // Whoever chose it with the keyboard goes along.
    if (typed) body?.querySelector('button')?.focus();
  };
  // The pill is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });

  /** Without room for a drop on its left, it only counts what waits. */
  const room = (node: HTMLElement) => {
    const screen = corner ? node.closest<HTMLElement>('[data-layer]') ?? node : node;
    const watch = new ResizeObserver(() => { small = screen.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); });
    watch.observe(screen);
    return () => watch.disconnect();
  };
  /** How wide it is at rest, which counts on while it says something else. */
  const resting = (node: HTMLElement) => {
    const watch = new ResizeObserver(() => { if (node.offsetWidth) width = node.offsetWidth + 2 * parseFloat(getComputedStyle(node).getPropertyValue('--space-nest')); });
    watch.observe(node);
    return () => watch.disconnect();
  };
  /** From the first of what is beside it up to its own far side. Their places are kept, connected or not. */
  const reaching = (node: HTMLElement) => {
    const first = () => (beside && node.parentElement!.querySelector<HTMLElement>(':scope > [data-lg-piece]')) || node;
    const watch = new ResizeObserver(() => { wide = node.offsetWidth; reach = node.offsetLeft + node.offsetWidth - first().offsetLeft; apart = node.offsetLeft - first().offsetLeft; });
    watch.observe(node);
    watch.observe(first());
    return () => watch.disconnect();
  };
</script>

<div class="pill" class:small class:saying={!!said.front} class:dropping={!!said.front && !small} class:held={!!corner} inert={!shown} {@attach room} {@attach follow('--beside', () => apart, 'push')} {@attach fade(() => shown)}>
  <!-- Far enough apart that nothing touches when it lifts or is pressed. A small screen has no hover, and needs the room. -->
  <Group at="top" gap={small ? 'nest' : 'gap'}>
    {@render beside?.()}
    <Surface material="glass" shape="circle" size="row" nest connected={!next || small || taken} onjoin={joined} label={drop && `Next, ${drop.title}`} onclick={take}>
      <span class="drop"><Swap id={drop?.id} what={drop}>{#snippet children({ faces, art, icon, tone })}{#if faces?.[0] ?? art}<Media size="control" shape="circle" art={faces?.[0]?.art ?? art} name="" />{:else if icon}<Icon name={icon} {tone} />{/if}{/snippet}</Swap></span>
    </Surface>
    <div class="body" bind:this={body} {@attach reaching} {@attach said.hold} {@attach pull(() => !!said.front, said.leave, 'up')}>
      <Surface material="glass" size="panel" shape="pill" nest holds label={said.front?.open ? [said.front.title, said.front.line].filter(Boolean).join(', ') : label} expanded={pressed} onclick={said.front?.open ?? onclick}>
        <div role="status">
          <Swap id={said.key ?? 'rest'} what={said.front ? { note: said.front, more: small ? said.others.length : 0 } : 'rest'} fit>
            {#snippet children(what)}{#if typeof what === 'string'}<div class="rest" data-ends aria-hidden="true" {@attach resting}>{@render rest()}</div>{:else}<div class="words"><Note note={plain(what.note)} more={what.more} /></div>{/if}{/snippet}
          </Swap>
        </div>
      </Surface>
    </div>
  </Group>
</div>

<style>
  .pill {
    --most: calc(var(--size-panel) - 2 * var(--space-nest));
    --beside: 0px;
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    justify-content: flex-end;
    padding: var(--space-edge);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .small { --most: min(var(--size-panel) - 2 * var(--space-nest), 100vw - 2 * var(--space-edge) - 2 * var(--space-nest)); }
  /* What holds it takes some of the width for itself. */
  .held { --most: min(var(--size-panel) - 4 * var(--space-nest), 100vw - 2 * var(--space-edge) - 4 * var(--space-nest)); }
  /* What holds it says where it stands. What is beside it takes no room there, it only comes out when nothing holds it. */
  .held { position: relative; inset: auto; padding: 0; margin-inline-start: calc(-1 * var(--beside)); }
  /* The place for the drop is only kept while there can be one, so what is beside the pill stands next to it. */
  .pill:not(.dropping) :global([data-lg-piece]:has(.drop)) { margin-inline-start: calc(-1 * (var(--height-row) + var(--space-gap))); }
  .small:not(.dropping) :global([data-lg-piece]:has(.drop)) { margin-inline-start: calc(-1 * (var(--height-row) + var(--space-nest))); }
  /* Held, the drop comes out past what holds it, which keeps hugging the pill. */
  .held:not(.small) :global([data-lg-piece]:has(.drop)) { margin-inline-start: calc(-1 * (var(--height-row) + var(--space-gap))); }
  /* Nor does it make what holds it any higher, whether it is there or not. */
  .held :global([data-lg-piece]:has(.drop)) { margin-block-end: calc(-1 * var(--height-row)); }
  /* More than fits goes out on the left, never on the right. */
  .pill > :global(.coastal-group) { flex: none; }
  .drop { display: contents; }
  .body { flex: none; }
  .saying .body { touch-action: none; }
  .words { width: max-content; max-width: var(--most); }
  /* At rest it is one control high, whatever it grows into. */
  .rest {
    --outer-height: calc(var(--size-control) - 2 * var(--space-nest));
    --outer-ink: calc(var(--space-gap) - var(--space-nest));
    display: flex;
    align-items: center;
    gap: var(--space-nest);
    height: var(--outer-height);
  }
</style>
