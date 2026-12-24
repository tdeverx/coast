<!--
  The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it
  turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner.
  Something that is still going on steps out into a circle beside it while there is news, and then goes back. When there is
  more news at once, the rest splits off below. Whatever belongs to it is glass of its own, and flows back in when it is done.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import Icon from '../elements/Icon.svelte';
  import Media from '../elements/Media.svelte';
  import Note from '../elements/Note.svelte';
  import Ring from '../elements/Ring.svelte';
  import { live, saying, type NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import { useCorner } from './corner';

  let { notes = [], activity: ongoing, onleave, label, pressed, onclick, shown = true, width = $bindable(0), reach = $bindable(0), over = $bindable(false), beside, children: rest }: {
    /** Everything there is to say, the newest first. Up to three at once, one below the other. */
    notes?: NoteContent[];
    /** What is going on while it is at rest, like a party. Show it in `children` too. A note that counts down or is on its way is one by itself. */
    activity?: NoteContent;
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
  /** Seconds the activity is said for when someone asks for it. */
  const AGAIN = 6;
  /** How much news is said at once. The activity can stand on top of it, so there are as many places below. */
  const MOST = 3, below = [0, 1, 2];
  const { focus, pull, follow } = useMotion();
  // In a `Player` it stands in that one's corner. It stays itself, and only tells how much room it takes.
  const corner = useCorner();
  /** What runs out first, then what is on its way. Only one has the circle, the others are said like any news. */
  const activity = $derived([...notes.filter(live), ...(ongoing ? [ongoing] : [])].sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity))[0]);
  const news = $derived(notes.filter((note) => note.id !== activity?.id));
  /** Someone wants to see the activity, so it goes before the news. */
  let asked = $state(false);
  const lone = $derived(!news.length && activity?.id !== ongoing?.id);
  // At rest again after a while, when it had been asked for. As a note it says for itself how long it stays.
  const first = $derived(!activity || !(asked || lone) ? undefined : activity.id === ongoing?.id ? { ...activity, stays: AGAIN } : activity);
  const leave = (note: NoteContent) => {
    if (note.id === activity?.id) asked = false;
    if (note.id !== ongoing?.id) onleave?.(note);
  };
  // While what it opens is open it is the way to close that, so what there is to say waits.
  const said = useSaying(() => news, () => shown && !pressed, leave, { most: MOST, lead: () => first });
  const apart = $derived(!!activity && !!said.front && said.front.id !== activity.id);
  $effect(() => { if (asked && !activity) asked = false; });
  // What flows back keeps what it was until it is in.
  let drop = $state.raw<NoteContent>(), typed = false, small = $state(false), wide = $state(0), room = $state<number>(), body = $state<HTMLElement>();
  let kept = $state.raw<(NoteContent | undefined)[]>(below.map(() => undefined)), foot = $state(0);
  $effect.pre(() => { if (apart) drop = activity; });
  $effect.pre(() => { const now = said.now; kept = untrack(() => kept).map((note, i) => now[i + 1] ?? note); });
  // Until it is small again, not only until there is nothing to say.
  $effect(() => { over = small && (!!said.front || wide > width + 1); });
  $effect(() => corner?.tell({ width, saying: !!said.front || wide > width + 1 }));
  /** Pressed, the circle flows in and the pill says what it was. The news it was saying splits off below. All of it in unison. */
  const take = (event: MouseEvent) => { typed = event.detail === 0; asked = true; };
  const joined = () => {
    // Whoever chose it with the keyboard goes along.
    if (typed && asked) body?.querySelector('button')?.focus();
    typed = false;
  };
  /** Only the last one says how many more there are. */
  const more = (i: number) => (i === said.now.length - 1 ? said.others.filter((note) => note.id !== activity?.id).length : 0);
  // The pill is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });

  /** Without room for a circle on its left, it goes below everything. */
  const measure = (node: HTMLElement) => {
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
  /** How far down the last one goes, for a circle that stands below them all. On its way in, the circle does not mind. */
  const footing = (node: HTMLElement) => {
    if (!apart) return;
    const last = said.now.length - 2;
    const read = () => { foot = last < 0 ? 0 : (node.children[last] as HTMLElement).offsetTop + (node.children[last] as HTMLElement).offsetHeight; };
    const watch = new ResizeObserver(read);
    read();
    for (const piece of node.children) watch.observe(piece);
    return () => watch.disconnect();
  };
  /** From the first of what is beside it up to its own far side. Their places are kept, connected or not. */
  const reaching = (node: HTMLElement) => {
    const first = () => (beside && node.parentElement!.querySelector<HTMLElement>(':scope > [data-lg-piece]')) || node;
    const watch = new ResizeObserver(() => { wide = node.offsetWidth; reach = node.offsetLeft + node.offsetWidth - first().offsetLeft; room = node.offsetLeft - first().offsetLeft; });
    watch.observe(node);
    watch.observe(first());
    return () => watch.disconnect();
  };
</script>

{#snippet says(note: NoteContent, count: number)}<div class="words"><Note note={plain(note)} more={count} /></div>{/snippet}

<div class="pill" class:small class:saying={!!said.front} class:dropping={apart && !small} class:held={!!corner} class:full={corner?.full} inert={!shown} {@attach measure} {@attach follow('--beside', () => room, 'push')} {@attach follow('--foot', () => foot, 'push')} {@attach focus(() => shown)}>
  <!-- Far enough apart that nothing touches when it lifts or is pressed. A small screen has no hover, and needs the room. -->
  <Group at="top" gap={small ? 'nest' : 'gap'}>
    {@render beside?.()}
    <Surface material="glass" shape="circle" size="row" nest connected={!apart} onjoin={joined} label={drop && [drop.title, drop.line].filter(Boolean).join(', ')} onclick={take}>
      <span class="drop"><Swap id={drop?.id} what={drop}>{#snippet children({ faces, art, icon, tone, done })}<span class="one">{#if faces?.[0] ?? art}<Media size="control" shape="circle" art={faces?.[0]?.art ?? art} name="" />{:else if icon}<Icon name={icon} {tone} />{/if}{#if done !== undefined}<Ring {done} />{/if}</span>{/snippet}</Swap></span>
    </Surface>
    <div class="stack" {@attach reaching} {@attach said.hold}>
      <div class="body" bind:this={body} {@attach pull(() => !!said.front, said.leave, 'up')}>
        <Surface material="glass" size="panel" shape="pill" nest holds label={said.front?.open ? [said.front.title, said.front.line].filter(Boolean).join(', ') : label} expanded={pressed} onclick={said.front?.open ?? onclick}>
          <div role="status">
            <Swap id={said.key ?? 'rest'} what={said.front ? { note: said.front, more: more(0) } : 'rest'} fit>
              {#snippet children(what)}{#if typeof what === 'string'}<div class="rest" data-ends aria-hidden="true" {@attach resting}>{@render rest()}</div>{:else}{@render says(what.note, what.more)}{/if}{/snippet}
            </Swap>
          </div>
        </Surface>
      </div>
      <div class="below" {@attach footing}>
        {#each below as i (i)}
          {@const note = kept[i]}
          <Surface material="glass" size="panel" shape="pill" nest holds connected={!said.now[i + 1]} label={note && [note.title, note.line].filter(Boolean).join(', ')} onclick={note?.open ?? onclick}>
            <div role="status"><Swap id={note && saying(note)} what={note && { note, more: more(i + 1) }} fit>{#snippet children(what)}{@render says(what.note, what.more)}{/snippet}</Swap></div>
          </Surface>
        {/each}
      </div>
    </div>
  </Group>
</div>

<style>
  .pill {
    --most: calc(var(--size-panel) - 2 * var(--space-nest));
    --beside: 0px;
    --foot: 0px;
    /* How far what holds it reaches past it, which counts for what stands below. */
    --past: 0px;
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
  .full { --most: min(var(--size-panel) - 4 * var(--space-nest), 100vw - 2 * var(--space-edge) - 4 * var(--space-nest)); }
  /* What holds it says where it stands. What is beside it takes no room there, it only comes out when nothing holds it. */
  .full { --past: var(--space-nest); }
  .held { position: relative; inset: auto; padding: 0; margin-inline-start: calc(-1 * var(--beside)); }
  /* The place for the drop is only kept while there can be one, so what is beside the pill stands next to it. */
  .pill:not(.dropping) :global([data-lg-piece]:has(.drop)) { margin-inline-start: calc(-1 * (var(--height-row) + var(--space-gap))); }
  /* On a small screen it stands below them all. */
  .small :global([data-lg-piece]:has(.drop)) { position: absolute; top: calc(100% + max(var(--foot), var(--past)) + var(--space-nest)); right: calc(-1 * var(--past)); }
  /* Held, the drop comes out past what holds it, which keeps hugging the pill. */
  .held:not(.small) :global([data-lg-piece]:has(.drop)) { margin-inline-start: calc(-1 * (var(--height-row) + var(--space-gap))); }
  /* Nor does it make what holds it any higher, whether it is there or not. */
  .held :global([data-lg-piece]:has(.drop)) { margin-block-end: calc(-1 * var(--height-row)); }
  /* More than fits goes out on the left, never on the right. */
  .pill > :global(.coastal-group) { position: relative; flex: none; }
  .drop { display: contents; }
  .one { position: relative; display: block; }
  .stack { position: relative; flex: none; }
  .saying .body { touch-action: none; }
  /* Their places are kept, out or not. They take no room beside the pill, so it alone says where the circle stands. */
  .below { position: absolute; top: 100%; right: calc(-1 * var(--past)); display: grid; justify-items: end; width: max-content; gap: var(--space-gap); padding-top: calc(var(--space-gap) + var(--past)); }
  .small .below { gap: var(--space-nest); padding-top: calc(var(--space-nest) + var(--past)); }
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
