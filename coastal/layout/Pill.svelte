<!--
  The living corner at the top right. At rest it is one button, as big as what is in it. When there is something to say it
  turns into that, and back again: one piece of glass that grows and shrinks, always with the same corner.
  Something that is still going on steps out into a circle beside it while there is news, and then goes back. When there is
  more news at once, the rest splits off below. Whatever belongs to it is glass of its own, and flows back in when it is done.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { ComponentProps } from 'svelte';
  import Avatar from '../elements/Avatar.svelte';
  import Icon from '../elements/Icon.svelte';
  import Media from '../elements/Media.svelte';
  import Note from '../elements/Note.svelte';
  import Ring from '../elements/Ring.svelte';
  import { live, saying, type NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import Surface from '../elements/Surface.svelte';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { placeOf } from '../materials/liquid-glass/surface-context';
  import { useSpring } from '../materials/spring';
  import Swap from '../materials/Swap.svelte';
  import { useAside } from './aside.svelte';
  import { useCorner } from './corner';
  import { resized } from '../materials/resized';
  import { together as measureTogether } from '../materials/together';
  import { lasts } from '../tokens/hands';

  let { notes = [], activity: ongoing, onleave, you, label, pressed, onclick, shown = true, upright = false, foot: low = false, width = $bindable(0), reach = $bindable(0), over = $bindable(false), beside, children: rest }: {
    /** Everything there is to say, the newest first. Up to three at once, one below the other. */
    notes?: NoteContent[];
    /** What is going on while it is at rest, like a party. Show it in `children` too. A note that counts down or is on its way is one by itself. */
    activity?: NoteContent;
    /** This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `notes`. */
    onleave?: (note: NoteContent, sent: boolean) => void;
    /** Whose it is, first in it at rest. When it opens a side, this picture goes over into the header there, and comes back when that closes. */
    you?: Pick<ComponentProps<typeof Avatar>, 'name' | 'art' | 'status'>;
    /** What the button does, for a screen reader. */
    label: string;
    /** Whether the side it opens is open. With `you` nothing of it stays then: it flows into what is `beside` it, which takes its place. Without, it stays, to close it again. */
    pressed?: boolean;
    onclick: (event: MouseEvent) => void;
    /** Lets it step aside, like when a film hides its controls. */
    shown?: boolean;
    /** Stands upright at rest, with what is in it below each other, on top of a `Rail`. In a `Player` it lies down. Lay out `children` the same way: they hear it. */
    upright?: boolean;
    /** Stands at the foot of what holds it, like the one of `last` in a `Rail`, and grows up from there: the rest of the news splits off above. Everything else about it is the same. */
    foot?: boolean;
    /** How wide it is at rest, in px, to pass on to the `Dock` along the top as `leave`. */
    width?: number;
    /** How wide it is together with what is `beside` it, in px, for what stands left of both. */
    reach?: number;
    /** On a small screen, saying something takes the whole width: let what else is up there step aside. */
    over?: boolean;
    /** What pulls away from it to its left: glass surfaces like the buttons of the side it opens. Hand each what this gets as `connected`. */
    beside?: Snippet<[joined: boolean | number]>;
    /** What else is in it at rest, only to look at: the pill itself is the button. */
    children?: Snippet<[upright: boolean]>;
  } = $props();
  /** How much news is said at once. The activity can stand on top of it, so there are as many places below. by hand: as many as fit under each other on a phone */
  const MOST = 3, below = [0, 1, 2];
  const { focus, pull, follow } = useMotion();
  // In a `Player` it stands in that one's corner. It stays itself, and only tells how much room it takes.
  const corner = useCorner(), stands = $derived(upright && !corner?.full);
  /** What runs out first, then what is on its way. Only one has the circle, the others are said like any news. */
  const activity = $derived([...notes.filter(live), ...(ongoing ? [ongoing] : [])].sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity))[0]);
  const news = $derived(notes.filter((note) => note.id !== activity?.id));
  /** Someone wants to see the activity, so it goes before the news. */
  let asked = $state(false);
  const lone = $derived(!news.length && activity?.id !== ongoing?.id);
  // At rest again after a while, when it had been asked for. As a note it says for itself how long it stays.
  const first = $derived(!activity || !(asked || lone) ? undefined : activity.id === ongoing?.id ? { ...activity, stays: lasts.read } : activity);
  const leave = (note: NoteContent, sent: boolean) => {
    if (note.id === activity?.id) asked = false;
    if (note.id !== ongoing?.id) onleave?.(note, sent);
  };
  const aside = useAside();
  /** How far it is one with what is beside it, in the hand of whoever pushes the side away. */
  const left = $derived(!!pressed && !!you), gone = $derived(left && (aside.held ? 1 - aside.held : true));
  const together = $derived(pressed ? aside.held || false : true);
  // While the side is open there is no pill, so what there is to say waits, also until the picture is back. A page beside the strip stands where a note would.
  const said = useSaying(() => news, () => shown && !pressed && !aside.away && !aside.page, leave, { most: MOST, lead: () => first });
  const apart = $derived(!!activity && !!said.front && said.front.id !== activity.id);
  $effect(() => { if (asked && !activity) asked = false; });
  // What flows back keeps what it was until it is in.
  let drop = $state.raw<NoteContent>(), typed = false, small = $state(false), wide = $state(0), high = $state(0), room = $state<number>(), past = $state(0), body = $state<HTMLElement>();
  let kept = $state.raw<(NoteContent | undefined)[]>(below.map(() => undefined)), foot = $state(0);
  $effect.pre(() => { if (apart) drop = activity; });
  $effect.pre(() => { const now = said.now; kept = untrack(() => kept).map((note, i) => now[i + 1] ?? note); });
  // Until it is small again, not only until there is nothing to say.
  $effect(() => { over = small && (!!said.front || wide > width + 1); });
  $effect(() => corner?.tell({ width, saying: !!said.front || wide > width + 1, gone: left || !shown }));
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
    const screen = corner || low ? node.closest<HTMLElement>('[data-layer]') ?? node : node;
    return resized(() => { small = screen.clientWidth < 2 * parseFloat(getComputedStyle(node).getPropertyValue('--size-panel')); }, screen);
  };
  /** How wide it is at rest, which counts on while it says something else. Not the one that leaves: a film turns it round and straight back, and it would stay as wide as it never got. */
  const resting = (node: HTMLElement) => {
    const read = () => {
      if (!node.offsetWidth) return;
      const style = getComputedStyle(node), size = (name: string) => parseFloat(style.getPropertyValue(name)), nest = 2 * size('--space-nest');
      width = node.offsetWidth + nest;
      high = size('--space-edge') + node.offsetHeight + nest;
    };
    // Reserve the space in the bar as the contents change, after the pieces in it have their size.
    const leave = measureTogether(node, read), stop = resized(read, node);
    const changed = new MutationObserver(() => measureTogether(node, read));
    changed.observe(node, { childList: true });
    return () => { changed.disconnect(); leave(); stop(); };
  };
  $effect(() => { if (low) return; aside.pill = stands && shown ? high : 0; return () => { aside.pill = 0; }; });
  /** How far down the last one goes, for a circle that stands below them all. On its way in, the circle does not mind. */
  const footing = (node: HTMLElement) => {
    if (!apart) return;
    const last = said.now.length - 2;
    const read = () => { foot = last < 0 ? 0 : (node.children[last] as HTMLElement).offsetTop + (node.children[last] as HTMLElement).offsetHeight; };
    read();
    return resized(read, ...node.children);
  };
  /** From the first of what is beside it up to its own far side. Their places are kept, connected or not. */
  const reaching = (node: HTMLElement) => {
    const others = () => (beside ? [...node.parentElement!.querySelectorAll<HTMLElement>(':scope > [data-lg-piece]:not(:has(.drop))')] : []);
    const first = () => others()[0] ?? node;
    return resized(() => {
      const last = others().at(-1);
      wide = node.offsetWidth; room = node.offsetLeft - first().offsetLeft;
      past = last ? node.offsetLeft + wide - last.offsetLeft - last.offsetWidth : 0;
      // All of them together too: on a small screen they stand closer, and only that gets smaller.
    }, node, first(), node.parentElement!);
  };
  // Without the pill, what is beside it stands where that was.
  $effect(() => { reach = wide + (room ?? 0) - (left ? past : 0); });

  type Place = ReturnType<typeof placeOf>;
  let root = $state<HTMLElement>(), home = $state<HTMLElement>(), traveller = $state<HTMLElement>(), from: Place | undefined;
  /** The way to the side, on the spring the side itself comes on. What is beside it moves up, and the picture goes over, from the one place to the other as they are now. */
  const way = useSpring('push', untrack(() => Number(left)), go);
  /** Where the picture starts and ends. Read once, and again when something there changes size: read on the way, every step would lay the page out twice. */
  let ends: { from: Place; there: Place; base: Place } | undefined;
  const read = (to: HTMLElement, traveller: HTMLElement) => {
    if (home?.offsetWidth) from = placeOf(home);
    return from && { from, there: placeOf(to), base: placeOf(traveller.offsetParent as HTMLElement) };
  };
  $effect(() => {
    const nodes = [home, home?.closest<HTMLElement>('.coastal-group'), root, aside.face, aside.face?.closest<HTMLElement>('aside')].filter((node) => !!node);
    ends = undefined;
    return nodes.length ? resized(() => { ends = undefined; if (aside.away) go(); }, ...nodes) : undefined;
  });
  function go() {
    const share = way.value, to = aside.whole ?? aside.face;
    if (you && to && traveller && !ends) ends = read(to, traveller);
    root?.style.setProperty('--over', share.toFixed(4));
    if (share === Number(left) && !aside.held) return void (aside.away = false);
    if (!you || !to || !traveller) return;
    if (!ends) return;
    const { from, there, base } = ends, at = (a: number, b: number) => a + (b - a) * share;
    const size = at(from.width, there.width);
    traveller.style.width = traveller.style.height = `${size.toFixed(2)}px`;
    traveller.style.translate = `${(at(from.x, there.x) - base.x).toFixed(2)}px ${(at(from.y, there.y) - base.y).toFixed(2)}px`;
    aside.away = true;
  }
  $effect(() => {
    const to = left ? 1 - aside.held : 0;
    // Already there it stays there, also when it was about to leave: the side made way for a `Stage`, and the picture is in use again.
    untrack(() => { if (aside.held || way.value === to) { way.at(to); go(); } else { go(); way.to(to); } });
  });
  $effect(() => () => way.stop());
</script>

{#snippet says(note: NoteContent, count: number)}<div class="words"><Note note={plain(said.timed(note))} more={count} /></div>{/snippet}

<div class="pill" class:low class:small class:saying={!!said.front} class:dropping={apart && !small} class:held={!!corner} class:full={corner?.full} inert={!shown} bind:this={root} {@attach measure} {@attach follow('--past-it', () => past, 'push')} {@attach follow('--beside', () => room, 'push')} {@attach follow('--foot', () => foot, 'push')} {@attach focus(() => shown)}>
  <!-- Far enough apart that nothing touches when it lifts or is pressed. A small screen has no hover, and needs the room. -->
  <Group at={low ? 'bottom' : 'top'} gap={small ? 'nest' : 'gap'}>
    {@render beside?.(together)}
    <Surface material="glass" shape="circle" size="row" nest connected={!apart} onjoin={joined} label={drop && [drop.title, drop.line].filter(Boolean).join(', ')} onclick={take}>
      <span class="drop"><Swap id={drop?.id} what={drop}>{#snippet children({ faces, art, icon, tone, done })}<span class="one">{#if faces?.[0] ?? art}<Media size="control" shape="circle" art={faces?.[0]?.art ?? art} name="" />{:else if icon}<Icon name={icon} {tone} />{/if}{#if done !== undefined}<Ring {done} />{/if}</span>{/snippet}</Swap></span>
    </Surface>
    <div class="stack" {@attach reaching} {@attach said.hold}>
      <div class="body" bind:this={body} {@attach pull(() => !!said.front, said.leave, 'up')}>
        <Surface material="glass" size="panel" shape="pill" nest holds connected={gone} label={said.front?.open ? [said.front.title, said.front.line].filter(Boolean).join(', ') : label} expanded={pressed} onclick={said.front?.open ?? onclick}>
          <div role="status">
            <Swap id={said.key ?? (stands ? 'upright' : 'rest')} what={said.front ? { note: said.front, more: more(0) } : stands ? 'upright' : 'rest'} fit stands={low ? 'right' : undefined}>
              {#snippet children(what, here)}{#if typeof what === 'string'}<div class="rest" class:upright={what === 'upright'} data-ends aria-hidden="true" {@attach here && resting}>{#if you}<span class="you" class:away={aside.away || left} bind:this={home}><Swap fit id={you.name} what={you}>{#snippet children(you)}<Avatar {...you} />{/snippet}</Swap></span>{/if}{@render rest?.(what === 'upright')}</div>{:else}{@render says(what.note, what.more)}{/if}{/snippet}
            </Swap>
          </div>
        </Surface>
      </div>
      <div class="below" {@attach footing}>
        {#each below as i (i)}
          {@const note = kept[i]}
          <Surface material="glass" size="panel" shape="pill" nest holds connected={!said.now[i + 1]} label={note && [note.title, note.line].filter(Boolean).join(', ')} onclick={note?.open ?? onclick}>
            <div role="status"><Swap id={note && saying(note)} what={note && { note, more: more(i + 1) }} fit stands={low ? 'right' : undefined}>{#snippet children(what)}{@render says(what.note, what.more)}{/snippet}</Swap></div>
          </Surface>
        {/each}
      </div>
    </div>
  </Group>
  {#if you}<span class="traveller" class:away={!aside.away} aria-hidden="true" data-lg-ignore bind:this={traveller}><Avatar {...you} size="fill" /></span>{/if}
</div>

<style>
  .pill {
    --most: calc(var(--size-panel) - 2 * var(--space-nest));
    --beside: 0px;
    --foot: 0px;
    /* From here, 0, to the side it opens, 1, and how far what is beside it moves up for that. */
    --over: 0;
    --past-it: 0px;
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
  /* What holds it says where its foot is. */
  .low { inset: auto 0 0; padding: 0; }
  .small { --most: min(var(--size-panel) - 2 * var(--space-nest), var(--width-page) - 2 * var(--space-nest)); }
  /* What holds it takes some of the width for itself. by hand: the pill and the player round it, two sides each */
  .full { --most: min(var(--size-panel) - 4 * var(--space-nest), var(--width-page) - 4 * var(--space-nest)); }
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
  .pill > :global(.coastal-group) { position: relative; flex: none; translate: calc(var(--over) * var(--past-it)); }
  /* As near to the edge as the picture in a `Player` is to its own, all the way round. What stands beside it keeps its place. */
  .you { flex: none; margin-inline-start: calc(var(--space-tight) - var(--space-nest)); }
  /* Words behind another picture end the pill like any words do. */
  .rest > :global(:last-child:has([data-body]) .stack > :last-child:not([data-body], :has([data-body]))) { margin-inline-end: var(--outer-ink); }
  .you:last-child { margin-inline-end: calc(var(--space-tight) - var(--space-nest)); }
  /* Pictures that end the pill stand as near to its edge as yours does where it begins. */
  .rest > :global(:last-child:has([data-body]) .stack > :last-child:is([data-body], :has([data-body]))) { margin-inline-end: calc(var(--space-tight) - var(--space-nest)); }
  /* Over all glass, or it would go out of focus under it. Its status stays behind: over there it stands beside the name. The rim is that of the faces there. */
  .traveller > :global(.avatar) { --marked: clamp(0, 1 - 2 * var(--over), 1); }
  .traveller { position: absolute; top: 0; left: 0; padding: calc(clamp(0, var(--over), 1) * var(--size-line)); border-radius: var(--radius-round); background: color-mix(in srgb, var(--canvas) calc(clamp(0, var(--over), 1) * 100%), transparent); }
  /* What a `Swap` holds says for itself whether it is in sight, so not by visibility. */
  .away { opacity: 0; }
  .drop { display: contents; }
  .one { position: relative; display: block; }
  .stack { position: relative; flex: none; }
  /* A finger on what it says holds that, and never the page. */
  .saying .stack { touch-action: none; }
  /* Their places are kept, out or not. They take no room beside the pill, so it alone says where the circle stands. */
  .below { position: absolute; top: 100%; right: calc(-1 * var(--past)); display: grid; justify-items: end; width: max-content; gap: var(--space-gap); padding-top: calc(var(--space-gap) + var(--past)); }
  .small .below { gap: var(--space-nest); padding-top: calc(var(--space-nest) + var(--past)); }
  /* From the foot up, so the first of them is still the nearest to the pill. */
  .low .below { top: auto; bottom: 100%; display: flex; flex-direction: column-reverse; align-items: end; padding-block: 0 var(--space-gap); }
  .words { width: max-content; max-width: var(--most); }
  /* At rest it is one control high, whatever it grows into. A picture in it is higher than the line, and goes out over and under it alike. */
  .rest {
    --outer-height: calc(var(--size-control) - 2 * var(--space-tight));
    --outer-ink: calc(var(--space-gap) - var(--space-nest));
    display: flex;
    align-items: center;
    gap: var(--space-nest);
    height: var(--size-control-small);
  }
  /* On its end: one control wide, and as high as what is in it. With one icon in it that is a circle. */
  .upright { flex-direction: column; justify-content: center; width: var(--size-control-small); height: max-content; min-height: var(--size-control-small); }
  .upright > .you { margin: calc(var(--space-tight) - var(--space-nest)); margin-block-end: 0; }
  .upright > .you:last-child { margin-block-end: calc(var(--space-tight) - var(--space-nest)); }
  .upright > :global(:last-child:has([data-body]) .stack > :last-child:is([data-body], :has([data-body]))) { margin-inline-end: 0; margin-block-end: calc(var(--space-tight) - var(--space-nest)); }
</style>
