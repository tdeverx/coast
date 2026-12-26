<!--
  The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge.
  Under a pointer or the keyboard it lifts, and what you can do with it comes up.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useOpener } from '../layout/menus.svelte';
  import { useRow } from '../layout/row.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import Button from './Button.svelte';
  import { corners as all, placed, poles, type CardBadge, type Corner, type Corners } from './card';
  import Icon, { type IconName } from './Icon.svelte';
  import Heads from './Heads.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import Options from './Options.svelte';
  import Sign from './Sign.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Stack from '../layout/Stack.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Words from './Words.svelte';
  import type { WordsBy } from './words';
  let { name, art, shape = 'poster', caption = false, line, badges = [], corners = {}, action, menu, place = 'page', kind, picked, aside: told = false, as, changes, href, onclick, onpoint }: {
    /** Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. */
    name: string;
    art?: string;
    /** A circle is for a person. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** The name under the picture, for a picture that does not say it itself, or `inside` it, in its foot. */
    caption?: boolean | 'inside';
    /** One line under the name, like which episode. Only with `caption`. */
    line?: string;
    /** Everything there is to say about it now. See `elements/card.ts`. */
    badges?: CardBadge[];
    /** Which of those stand where. This is what a person sets, once for all cards of a kind. */
    corners?: Corners;
    /** The one thing to do with it right here, in the middle. A finger finds it in the menu. */
    action?: { icon: IconName; label: string; onclick: () => void };
    /** `Cell`s, behind a button in the corner, a right click or a long press. */
    menu?: Snippet;
    /** On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape and what it knows. */
    place?: 'page' | 'side' | 'search';
    /** What it is, like Film. A search finds all sorts, so there it says so. */
    kind?: string;
    /** Whether it is one of those picked. Leave it out while nothing is being picked. */
    picked?: boolean;
    /** Another one beside it is pointed at. Cards in a `Section` know that by themselves. */
    aside?: boolean;
    /** Looks as if it is pointed at or held down, for a page that shows how that looks. */
    as?: 'near' | 'held';
    /** How the words of a badge give way to others. Without it they go out of focus. See `Words`. */
    changes?: WordsBy;
    href?: string;
    onclick?: (event: MouseEvent) => void;
    /** The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { focus, follow, share } = useMotion();
  const live = $derived(!!href || !!onclick || !!action || !!menu);
  const whole = useWhole(() => live, undefined, () => kept), answer = useAnswer(() => live, () => false);
  let more = $state<HTMLElement>();
  const opener = useOpener(() => ({ label: name, menu, element: more?.querySelector('button') ?? undefined }));

  // Each corner opens what is behind its badge.
  const spots = $state<Partial<Record<Corner, HTMLElement>>>({});
  const doors = Object.fromEntries(all.map((where) => [where, useOpener(() => ({ label: shown[where]?.label ?? name, menu: shown[where]?.menu, element: spots[where]?.querySelector<HTMLElement>('button:not([inert] *)') ?? undefined }))])) as Record<Corner, ReturnType<typeof useOpener>>;

  // Pointed at, or the keyboard is on something in it.
  let over = $state(false), at = $state(false), held = $state(false), asked = $state(false);
  /** What someone pointed at stays up while its badge is open. A finger did not point, so nothing comes up for it. */
  const show = (where: Corner) => { held = over || at; doors[where].toggle(); };
  const ask = (is: boolean) => { if (is) held = over || at; asked = is; };
  /** A menu of it is open. That has the pointer now, and the card stays as it was until it is gone. */
  const kept = $derived(opener.open || (held && (asked || all.some((where) => doors[where].open))));
  const used = $derived(as !== undefined || live && (over || at || kept));
  const down = $derived(as === 'held' || answer.steps > 2);
  const id = $props.id(), row = useRow(), aside = $derived(told || (row?.at !== undefined && row.at !== id));
  $effect(() => { const is = over || at || kept; untrack(() => { onpoint?.(is); row?.point(id, is); }); });
  $effect(() => () => row?.point(id, false));
  const round = $derived(shape === 'circle');
  const attend: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const past = pointed(node, (is) => { over = is; });
    node.addEventListener('focusin', (event) => { at = (event.target as Element).matches(':focus-visible'); }, { signal });
    // The browser also says this while a badge that has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', (event) => { if (!node.contains(event.relatedTarget as Node | null)) queueMicrotask(() => { if (!signal.aborted && !node.contains(document.activeElement)) at = false; }); }, { signal });
    return () => { past(); stop.abort(); };
  };
  // Its controls are glass, so they only exist while they can be seen: made out of sight, then they come into focus.
  let made = $state(false), here = $state(false);
  /** They were there out of sight once, so there is something to come from. Shown at the same time as they are made, they would be there at once. */
  let ready = false;
  $effect(() => { if (!used) here = false; else if (ready) here = true; else made = true; });
  const still = () => { $effect(() => untrack(() => { ready = here = used; })); };
  const gone = () => { if (!used) made = ready = false; };

  let near = $state(false);
  const watch: Attachment<HTMLElement> = (node) => nearScreen(node, (is) => { near = is; });
  const shown = $derived(placed(badges, round ? poles(corners) : corners));
  const says = $derived([name, picked && 'Selected', caption && line, ...Object.values(shown).map(({ label }) => label)].filter(Boolean).join(', '));

  /** On a circle the menu button comes up beside the badge on top, and the two stand in the middle together. So it has to know how wide that is. */
  let wide = $state(0);
  const reach: Attachment<HTMLElement> = (node) => { const stop = resized(() => { wide = node.offsetWidth; }, node); return () => { stop(); wide = 0; }; };

  /** Two badges beside each other that do not fit: those with an icon that says enough drop their words. */
  let tight = $state<Record<'top' | 'bottom', boolean>>({ top: false, bottom: false });
  const fits = (side: 'top' | 'bottom', pair: (CardBadge | undefined)[]): Attachment<HTMLElement> | undefined => {
    if (!pair.every(Boolean) || !pair.some((badge) => badge!.bare === 'tight')) return;
    return (node) => {
      const parts = [...node.children] as HTMLElement[];
      let whole = 0;
      const stop = resized(() => {
        const room = node.clientWidth, wide = parts.reduce((sum, part) => sum + part.offsetWidth, parseFloat(getComputedStyle(node).columnGap));
        if (!tight[side]) whole = wide;
        tight[side] = whole > room;
      }, node, ...parts);
      return () => { stop(); tight[side] = false; };
    };
  };
</script>

{#snippet badge(it: CardBadge, close: boolean, where: Corner)}
  {@const press = it.menu ? () => show(where) : it.onclick}
  {#if it.faces?.length}
    {@const many = it.faces.length > 2}
    <Surface material="clear" shape="round" size="small" nest="tight" fit label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      <Heads faces={it.faces.slice(0, many ? 1 : 2)} />
      {#if many}<span class="count"><Text role="small" counts>+{it.faces.length - 1}</Text></span>{/if}
    </Surface>
  {:else if it.sign}
    <Surface material="clear" shape={it.bare === true || (it.bare === 'tight' && close) ? 'circle' : 'round'} size="small" fit={!(it.bare === true || (it.bare === 'tight' && close))} leads label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      <Shimmer on={it.lit || undefined}><Stack across gap="tight"><Sign {...it.sign} size="small" />{#if !(it.bare === true || (it.bare === 'tight' && close))}{#if changes}<Words text={it.label} by={changes} role="small" />{:else}<Swap what={it.label}>{#snippet children(says)}<Text role="small">{says}</Text>{/snippet}</Swap>{/if}{/if}</Stack></Shimmer>
    </Surface>
  {:else}
    <Button size="small" material="clear" icon={it.icon} label={it.label} bare={!!it.icon && (it.bare === true || (it.bare === 'tight' && close))} pressed={it.on} tone={it.tone} {changes} lit={it.lit} colour={it.colour} opens={it.menu ? 'menu' : undefined} open={it.menu ? doors[where].open : undefined} onclick={press} />
  {/if}
{/snippet}

{#snippet corner(where: Corner, close: boolean)}<Swap id={shown[where]?.id} what={shown[where]}>{#snippet children(it)}{@render badge(it, close, where)}{/snippet}</Swap>{/snippet}

{#snippet picture()}
  <div class="picture" data-shape={shape} {@attach round && follow('--wide', () => wide || undefined, 'push')} {@attach whole} {@attach attend} {@attach watch}>
    <Look {shape} near={used} held={down} {picked} {aside} inside={caption === 'inside'} {name} {line}><Media {art} {name} {shape} /></Look>
    {#if !art && shape !== 'circle' && caption !== 'inside'}<span class="missing"><Text role={caption ? 'title' : 'body'}>{caption ? [...name][0] : name}</Text></span>{/if}
    {#if href}<a class="open" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint {@attach answer.watch} aria-label={says} {href} {onclick} draggable="false"></a>
    {:else if onclick}<button class="open" type="button" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint {@attach answer.watch} aria-label={says} {onclick}></button>{/if}
    {#if near || at}
      <div class="top" {@attach fits('top', [shown['top-left'], shown['top-right']])}>
        <div class="corner" class:aside={round} bind:this={spots['top-left']} {@attach round && share('--aside', () => here && !!menu, 'carry')} {@attach round && !!shown['top-left'] && reach}>{@render corner('top-left', tight.top)}</div>
        {#if !round}<div class="corner aside" bind:this={spots['top-right']} {@attach share('--aside', () => here && !!menu, 'carry')}>{@render corner('top-right', tight.top)}</div>{/if}
      </div>
      <div class="bottom" {@attach fits('bottom', [shown['bottom-left'], shown['bottom-right']])}>
        <div class="corner" bind:this={spots['bottom-left']}>{@render corner('bottom-left', tight.bottom)}</div>
        {#if !round}<div class="corner" bind:this={spots['bottom-right']}>{@render corner('bottom-right', tight.bottom)}</div>{/if}
      </div>
    {/if}
    {#if made}
      <div class="controls" inert={!here} {@attach focus(() => here, 'carry', { gone })} {@attach still}>
        {#if action}<div class="middle"><Button bare size="large" material="clear" icon={action.icon} label={action.label} onclick={action.onclick} /></div>{/if}
        {#if menu}<div class="more" class:lone={!shown['top-left']} bind:this={more}><Button bare size="small" material="clear" icon="more" label={`More for ${name}`} opens="menu" open={opener.open} onclick={() => opener.toggle()} /></div>{/if}
      </div>
    {/if}
  </div>
{/snippet}

{#if place !== 'page'}
  <!-- The same card as a line: its picture as high as a row without its gaps, its name, and what it knows without glass, since it stands on glass. -->
  {@const says = place === 'search' ? [kind, line].filter(Boolean).join(', ') : line}
  {@const known = Object.values(shown)}
  <div class="entry" data-lg-whole {@attach attend}>
    <Surface material="line" size="row" nest label={[name, says, ...known.map(({ label }) => label)].filter(Boolean).join(', ')} tells={{ named: true }} pointed={as !== undefined} pressed={picked || undefined} {onclick}><span class="row" data-ends>
      <Look {shape} small near={used} held={down} {picked} {aside}><Media {art} {name} {shape} size="control" /></Look>
      <span class="about"><Text lines={1}>{name}</Text>{#if says}<Text role="small" quiet lines={1}>{says}</Text>{/if}</span>
      <!-- Few enough to take in at a glance: one with words in the side, only signs in a search. -->
      {#each known.slice(0, 2) as it, i (it.id)}<span class="know">{#if it.faces}<Heads faces={it.faces.slice(0, 2)} />{:else}{#if it.sign}<Sign {...it.sign} size="small" />{:else if it.icon}<Icon name={it.icon} size="small" on={it.on} tone={it.tone} />{/if}{#if it.bare !== true && (place === 'side' ? i === 0 : !it.icon && !it.sign)}<Text role="small">{it.label}</Text>{/if}{/if}</span>{/each}
      {#if picked}<span class="know"><Icon name="checkCircle" size="small" /></span>{/if}
    </span></Surface>
  </div>
{:else}
<div class="card">
  {#if menu}<Options label={name} {menu} onopen={ask}>{@render picture()}</Options>{:else}{@render picture()}{/if}
  {#if caption && caption !== 'inside'}<div class="words" class:round={shape === 'circle'}><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</div>{/if}
</div>
{/if}

<style>
  .card { display: grid; gap: var(--space-nest); width: max-content; pointer-events: auto; }
  /* The picture has the nested gap round it on all sides, so the corners run side by side, and the row grows round it. Its words are a step further from it than that. */
  .row { --outer-height: calc(var(--height-row) - var(--space-nest)); flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-nest); }
  .about { flex: 1; min-width: 0; margin-inline-start: var(--space-tight); }
  .know { display: flex; flex: none; align-items: center; gap: var(--space-tight); }
  .entry { --corner: var(--outer-corner, var(--radius)); pointer-events: auto; border-radius: var(--corner); }
  .picture { --in: var(--space-nest); position: relative; width: max-content; }
  /* No corners, so a badge stands in the middle on top and in the foot, far enough in for its ends to stay clear of the round edge. */
  .picture[data-shape='circle'] { --in: var(--space-gap); --wide: 0px; }
  [data-shape='circle'] > :is(.top, .bottom) { justify-content: center; }
  .open { --corner: var(--radius); --side: var(--outer-card, var(--size-card)); position: absolute; inset: 0; padding: 0; border: 0; cursor: pointer; }
  [data-shape='circle'] > .open { border-radius: var(--radius-round); }
  .missing { position: absolute; inset: 0; display: grid; place-content: center; padding: var(--space-gap) 0; text-align: center; overflow-wrap: anywhere; }
  .top, .bottom, .controls { position: absolute; pointer-events: none; }
  .top, .bottom { left: var(--in); right: var(--in); display: flex; justify-content: space-between; gap: var(--space-tight); }
  .top { top: var(--in); }
  .bottom { bottom: var(--in); align-items: end; }
  .corner { flex: none; }
  /* What is only said is not in the way of what is under it. */
  .corner :global(.coastal-surface:not([data-press])) { pointer-events: none; }
  /* Makes room for the button that comes up beside it. */
  .aside { --aside: 0; translate: calc(var(--aside) * -1 * (var(--size-control) - var(--space-nest))); }
  [data-shape='circle'] .aside { translate: calc(var(--aside) * (var(--size-control) - var(--space-nest)) / -2); }
  .controls { inset: 0; opacity: 0; visibility: hidden; }
  .middle { position: absolute; inset: 0; display: grid; place-content: center; }
  .more { position: absolute; top: var(--in); right: var(--in); }
  [data-shape='circle'] .more { right: auto; left: calc((100% + var(--wide) + var(--space-gap) + var(--space-nest) - var(--size-control)) / 2); }
  [data-shape='circle'] .lone { left: calc((100% + var(--space-gap) - var(--size-control)) / 2); }
  .count { margin-inline-end: var(--space-tight); }
  /* As wide as the picture, however long the name is. */
  .words { width: 0; min-width: 100%; }
  .round { text-align: center; }
</style>
