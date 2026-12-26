<!--
  The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge.
  Under a pointer or the keyboard it lifts, and what you can do with it comes up.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useOpener } from '../layout/menus.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import Button from './Button.svelte';
  import { corners as all, placed, type CardBadge, type Corner, type Corners, type FitName, type LookName } from './card';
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
  let { name, art, shape = 'poster', caption = false, line, badges = [], corners = {}, action, menu, look = 'lift', place = 'page', fit = 'frame', wide, kind, picked, aside = false, done, as, href, onclick, onpoint }: {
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
    /** How it answers and how it says it is picked. See `elements/card.ts`. */
    look?: LookName;
    /** On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape, its look and what it knows. */
    place?: 'page' | 'side' | 'search';
    /** In a line: how pictures of every shape get along there. See `elements/card.ts`. */
    fit?: FitName;
    /** The same title as a wide picture, where there is one. For a line where all have a wide frame. */
    wide?: string;
    /** What it is, like Film. A search finds all sorts, so there it says so. */
    kind?: string;
    /** Whether it is one of those picked. Leave it out while nothing is being picked. */
    picked?: boolean;
    /** Another one beside it is pointed at, or picked. */
    aside?: boolean;
    /** How far along it is, from 0 to 1, for a look that shows it. */
    done?: number;
    /** Looks as if it is pointed at or held down, for a page that shows how that looks. */
    as?: 'near' | 'held';
    href?: string;
    onclick?: (event: MouseEvent) => void;
    /** The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. */
    onpoint?: (is: boolean) => void;
  } = $props();
  const { focus, share, follow } = useMotion();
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
  $effect(() => { onpoint?.(over || at || kept); });
  /** The plate is what answers there, and not the picture on it. */
  const plate = $derived(look === 'plate'), tints = $derived(look === 'lift' || look === 'frame' || look === 'cut');
  const steps = $derived(!tints ? 0 : as === 'held' ? 3 : Math.max(answer.steps, Number(used))); // by hand: held down is three steps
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
  const shown = $derived(placed(badges, corners));
  const says = $derived([name, caption && line, ...Object.values(shown).map(({ label }) => label)].filter(Boolean).join(', '));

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
    <Surface material="clear" shape={it.bare === true || (it.bare === 'tight' && close) ? 'circle' : 'round'} size="small" fit={!(it.bare === true || (it.bare === 'tight' && close))} label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      <Shimmer on={it.lit || undefined}><Stack across gap="tight"><Sign {...it.sign} size="small" />{#if !(it.bare === true || (it.bare === 'tight' && close))}<Text role="small">{it.label}</Text>{/if}</Stack></Shimmer>
    </Surface>
  {:else}
    <Button size="small" material="clear" icon={it.icon} label={it.label} bare={!!it.icon && (it.bare === true || (it.bare === 'tight' && close))} pressed={it.on} tone={it.tone} lit={it.lit} colour={it.colour} opens={it.menu ? 'menu' : undefined} open={it.menu ? doors[where].open : undefined} onclick={press} />
  {/if}
{/snippet}

{#snippet corner(where: Corner, close: boolean)}<Swap id={shown[where]?.id} what={shown[where]}>{#snippet children(it)}{@render badge(it, close, where)}{/snippet}</Swap>{/snippet}

{#snippet picture()}
  <div class="picture" data-shape={shape} data-look={look} {@attach !plate && whole} {@attach !plate && attend} {@attach watch}>
    <Look {look} {shape} near={used} held={down} {picked} {aside} {done} inside={caption === 'inside' && !plate} {name} {line}><Media {art} {name} {shape} /></Look>
    {#if !art && shape !== 'circle' && caption !== 'inside'}<span class="missing"><Text role={caption ? 'title' : 'body'}>{caption ? [...name][0] : name}</Text></span>{/if}
    {#if href}<a class="open" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint data-answer={steps} {@attach answer.watch} aria-label={says} {href} {onclick} draggable="false"></a>
    {:else if onclick}<button class="open" type="button" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint data-answer={steps} {@attach answer.watch} aria-label={says} {onclick}></button>{/if}
    {#if near || at}
      <div class="top" {@attach fits('top', [shown['top-left'], shown['top-right']])}>
        <div class="corner" bind:this={spots['top-left']}>{@render corner('top-left', tight.top)}</div>
        <div class="corner aside" bind:this={spots['top-right']} {@attach share('--aside', () => here && !!menu, 'carry')}>{@render corner('top-right', tight.top)}</div>
      </div>
      <div class="bottom" {@attach fits('bottom', [shown['bottom-left'], shown['bottom-right']])}>
        <div class="corner" bind:this={spots['bottom-left']}>{@render corner('bottom-left', tight.bottom)}</div>
        <div class="corner" bind:this={spots['bottom-right']}>{@render corner('bottom-right', tight.bottom)}</div>
      </div>
    {/if}
    {#if made}
      <div class="controls" inert={!here} {@attach focus(() => here, 'carry', { gone })} {@attach still}>
        {#if action}<div class="middle"><Button bare size="large" material="clear" icon={action.icon} label={action.label} onclick={action.onclick} /></div>{/if}
        {#if menu}<div class="more" bind:this={more}><Button bare size="small" material="clear" icon="more" label={`More for ${name}`} opens="menu" open={opener.open} onclick={() => opener.toggle()} /></div>{/if}
      </div>
    {/if}
  </div>
{/snippet}

{#if place !== 'page'}
  <!-- The same card as a line: its picture as high as a control, its name, and what it knows without glass, since it stands on glass. -->
  {@const says = place === 'search' ? [kind, line].filter(Boolean).join(', ') : line}
  {@const cut = fit === 'frame' || fit === 'fill' ? 'wide' : shape}
  {@const known = Object.values(shown)}
  <div class="entry" data-look={look} class:picked={picked && plate} data-lg-whole {@attach attend}>
    <Surface material="line" size="row" nest label={[name, says, ...known.map(({ label }) => label)].filter(Boolean).join(', ')} tells={{ named: true }} pointed={as !== undefined} pressed={picked && !plate ? picked : undefined} {onclick}>
      <span class="lead" data-fit={fit} data-shape={shape}><Look {look} shape={cut} small near={used} held={down} {picked} {aside} {done}><Media art={cut === 'wide' ? wide ?? art : art} {name} shape={fit === 'frame' && !wide ? shape : cut} size="control" framed={fit === 'frame' && !wide} /></Look></span>
      <span class="about"><Text lines={1}>{name}</Text>{#if says}<Text role="small" quiet lines={1}>{says}</Text>{/if}</span>
      <!-- Few enough to take in at a glance: one with words in the side, only signs in a search. -->
      {#each known.slice(0, 2) as it, i (it.id)}<span class="know">{#if it.faces}<Heads faces={it.faces.slice(0, 2)} />{:else}{#if it.sign}<Sign {...it.sign} size="small" />{:else if it.icon}<Icon name={it.icon} size="small" on={it.on} tone={it.tone} />{/if}{#if it.bare !== true && (place === 'side' ? i === 0 : !it.icon && !it.sign)}<Text role="small">{it.label}</Text>{/if}{/if}</span>{/each}
      {#if picked && look !== 'cut'}<span class="know"><Icon name="checkCircle" size="small" /></span>{/if}
    </Surface>
  </div>
{:else}
<div class="card" class:plate class:picked={picked && plate} data-corner={plate ? '' : undefined} data-far={plate ? (as === 'held' || answer.steps > 2 ? 'held' : used ? 'near' : undefined) : undefined} {@attach plate && whole} {@attach plate && attend}>
  {#if menu}<Options label={name} {menu} onopen={ask}>{@render picture()}</Options>{:else}{@render picture()}{/if}
  {#if plate}
    <!-- Its room is always there, so every plate is as high as the next. -->
    <span class="bar" class:none={!done || done >= 1}><span {@attach follow('--full', () => done ?? 0, 'push', '')}></span></span>
    <div class="words" class:round><Stack across gap="nest"><span class="about"><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</span>{#if picked || done === 1}<Icon name={picked ? 'checkCircle' : 'check'} />{/if}</Stack></div>
  {:else if caption && caption !== 'inside'}<div class="words" class:round={shape === 'circle'}><Text as="p" lines={1}>{name}</Text>{#if line}<Text as="p" role="small" quiet lines={1}>{line}</Text>{/if}</div>{/if}
</div>
{/if}

<style>
  .card { display: grid; gap: var(--space-nest); width: max-content; pointer-events: auto; }
  /* The plate is as far round the picture as anything nested, so the two corners run side by side. */
  .plate { --corner: calc(var(--radius) + var(--space-nest)); --side: var(--size-card); --far: 0; padding: var(--space-nest); background: color-mix(in srgb, var(--ink) calc(var(--opacity-quiet) + var(--far) * var(--opacity-hover)), transparent); transition: background var(--motion), color var(--motion); }
  [data-far='near'] { --far: 1; }
  [data-far='held'] { --far: 3; } /* by hand: the steps of an answer, as in tokens/ink.css */
  .plate .words { margin-block: var(--space-tight) var(--space-tight); }
  .plate .words, .entry .about { --share-quiet: var(--opacity-shade); }
  .plate.picked { background: var(--highlight); }
  /* What stands on a white plate turns dark. What stands on the picture does not. */
  .plate.picked > :is(.bar, .words), .entry.picked { --ink: var(--canvas); color: var(--ink); }
  .bar { position: relative; display: block; height: var(--space-tight); border-radius: var(--radius-round); background: var(--fill-quiet); overflow: clip; }
  .none { visibility: hidden; }
  .bar > span { --full: 0; width: calc(var(--full) * 100%); position: absolute; inset: 0 auto 0 0; background: var(--ink); border-radius: inherit; }
  .about { flex: 1; min-width: 0; }
  .lead { flex: none; display: grid; justify-items: center; }
  /* As much picture in every shape: a poster is as high as the row, and the others are as large as it is. */
  [data-fit='even'] { --room: var(--outer-height, var(--size-control)); min-width: calc(var(--room) * 1.0887); } /* by hand: as wide as the wide one gets */
  [data-fit='even']:is([data-shape='square'], [data-shape='circle']) > :global(*) { --outer-height: calc(var(--room) * 0.8165); } /* by hand: √⅔ */
  [data-fit='even'][data-shape='wide'] > :global(*) { --outer-height: calc(var(--room) * 0.6124); } /* by hand: √(⅔ × 9/16) */
  .know { display: flex; flex: none; align-items: center; gap: var(--space-tight); }
  .entry { --corner: var(--outer-corner, var(--radius)); pointer-events: auto; border-radius: var(--corner); }
  .entry.picked { background: var(--highlight); }
  .picture { --in: var(--space-nest); position: relative; width: max-content; }
  /* Where the round edge is as far away as a side is elsewhere. by hand: (1 - √½) / 2 of the width */
  .picture[data-shape='circle'] { --in: calc(100% * 0.146); }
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
  .controls { inset: 0; opacity: 0; visibility: hidden; }
  .middle { position: absolute; inset: 0; display: grid; place-content: center; }
  .more { position: absolute; top: var(--in); right: var(--in); }
  .count { margin-inline-end: var(--space-tight); }
  /* As wide as the picture, however long the name is. */
  .words { width: 0; min-width: 100%; }
  .round { text-align: center; }
</style>
