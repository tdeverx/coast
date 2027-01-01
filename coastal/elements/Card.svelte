<!--
  The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge.
  Under a pointer or the keyboard it lifts, and what you can do with it comes up.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useOpener } from '../layout/menus.svelte';
  import { useRow } from '../layout/row.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { useColours } from '../materials/colours.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import Themed from '../materials/Themed.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import { lasts, moves } from '../tokens/hands';
  import { SIDE } from '../tokens/screen';
  import Button from './Button.svelte';
  import { closer, corners as all, placed, poles, raised, type CardBadge, type Corner, type Corners } from './card';
  import Icon, { type IconName } from './Icon.svelte';
  import Heads from './Heads.svelte';
  import type { By } from './note';
  import Plane from '../materials/Plane.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import Options from './Options.svelte';
  import Sign from './Sign.svelte';
  import Shimmer from '../effects/Shimmer.svelte';
  import Stack from '../layout/Stack.svelte';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Trailer from './Trailer.svelte';
  import Shade from '../materials/Shade.svelte';
  import Wall from './Wall.svelte';
  import type { Part } from './crop';
  import Changing from './Changing.svelte';
  import Named from './Named.svelte';
  let { name, art, wall, picture: drawn, icon, shape = 'poster', size = 'card', logo, caption: named = false, line, by, leads, does, across = false, nest, aloud, trailer, hushed, badges = [], corners = {}, slim = false, action, menu, place = 'page', kind, picked, aside: told = false, same, as, href, onclick, onpoint, onrest, out = false }: {
    /** Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. */
    name: string;
    /** Its picture, or several to try in turn, see `Media`. */
    art?: string | string[];
    /** In place of `art`, on a `large` one: posters as a wall behind its name, for what has no picture of its own but many titles, like a club. It scrolls while someone points at it, see `Wall`. */
    wall?: string[];
    /** In place of `art`: what draws the picture, for a card that is cut another way, like in a `Strip` or a `Guide`. */
    picture?: Snippet;
    /** What it is, like a film or a book. It stands where the picture is missing, and without one the name does. */
    icon?: IconName;
    /** A circle is for a person. */
    shape?: 'poster' | 'wide' | 'square' | 'circle';
    /** `large` is for the few worth stopping at, wide and in a `Section` of their own: as high as a panel, never wider than the page has room for. It always has its name `inside`. `alone` is for the one at the top of what is about it, like someone's picture: in the middle, half as wide as the side wherever it stands, with room round it. `small` is for where very many stand together. */
    size?: 'small' | 'card' | 'large' | 'alone';
    /** Its name as a picture, see-through round it. Only on a large one, a smaller one has no room for it. */
    logo?: string;
    /** The name under the picture, for a picture that does not say it itself, or `inside` it, in its foot. */
    caption?: boolean | 'inside';
    /** One line under the name, like which episode. Only with `caption`. */
    line?: string;
    /** Whose doing this card is about, on a line under that. Their name leads to them, the rest of the card to the title. Only with the name under it. */
    by?: By;
    /** What a press on it does, said on a button in the foot of a `large` one, like Learn more. It is always there, and does the same as the card. With an `onclick` of its own it is the first thing to do with it instead, and what opens the card stands in `does`, an `info` as everywhere. `pressed` for one that stays on. */
    leads?: { icon: IconName; label: string; pressed?: boolean; onclick?: () => void };
    /** A `large` one takes the whole width of what it stands in, at the page's usual distance from its sides: the feature row as a card. For one thing a `Section` is about, with `list="whole"`. */
    across?: boolean;
    /** What was said about it, standing in its foot: a `Bubble` or a few. In one that goes `across` they stand at its far end, as wide as a panel. It is pressed by itself, the rest of the card opens the card. It receives `above` when the two must share a column. Give it just the latest message there. */
    nest?: Snippet<[above: boolean]>;
    /** `Button`s without glass, beside the one it `leads` with, on a `large` one: what else to do with it. In place of the `action` in the middle, which would be in the way of a trailer. */
    does?: Snippet;
    /** A `Button` at the other end of that line, like the sound of its trailer. */
    aloud?: Snippet;
    /** Plays over its picture while `play` is on, on a `large` one. See `Trailer`. */
    trailer?: { src: string; part?: Part; play: boolean; sound?: boolean; onplay?: () => void; onend?: () => void; onfail?: () => void };
    /** Everything on the picture steps aside, so there is only the picture or its trailer. Taken away again, it comes back into focus. Leave it out for one that never does. */
    hushed?: boolean;
    /** Everything there is to say about it now. See `elements/card.ts`. */
    badges?: CardBadge[];
    /** Which of those stand where. This is what a person sets, once for all cards of a kind. */
    corners?: Corners;
    /** It is as narrow as one button now, like a closed `Strip`: nothing comes up in its middle or beside its badge. A right click and a long press still open its menu. */
    slim?: boolean;
    /** The one thing to do with it right here, in the middle. A finger finds it in the menu. */
    action?: { icon: IconName; label: string; onclick: () => void };
    /** `Cell`s, behind a button in the corner, a right click or a long press. Without `href`, `onclick` and `action` a press on the card opens it too. */
    menu?: Snippet;
    /** On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape and what it knows. */
    place?: 'page' | 'side' | 'search';
    /** What it is, like Movie. A search finds all sorts, so there it says so. */
    kind?: string;
    /** Whether it is one of those picked. Leave it out while nothing is being picked. */
    picked?: boolean;
    /** Another one beside it is pointed at. Cards in a `Section` know that by themselves. */
    aside?: boolean;
    /** Two in a row with the same word here are the same title: pointed at one, the other does not step back either. */
    same?: string;
    /** Looks as if it is pointed at or held down, for a page that shows how that looks. */
    as?: 'near' | 'held';
    href?: string;
    onclick?: (event: MouseEvent) => void;
    /** The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. */
    onpoint?: (is: boolean) => void;
    /** Someone stays on it for two seconds: a pointer that lies still, or the keyboard. Hears its picture, and what was under the pointer if that does something itself. */
    onrest?: (picture: HTMLElement, on?: HTMLElement) => void;
    /** It is out of its row, larger, see `Grows`. Its place stays as it was, and there is nothing of it to see there. */
    out?: boolean;
  } = $props();
  const { focus, follow, share } = useMotion();
  const large = $derived(size === 'large' && place === 'page'), spans = $derived(large && across), caption = $derived(large ? 'inside' : named);
  const live = $derived(!!href || !!onclick || !!action || !!menu);
  const whole = useWhole(() => live, undefined, () => kept), answer = useAnswer(() => live, () => false);
  let more = $state<HTMLElement>(), body = $state<HTMLElement>();
  /** With a menu and nothing else to do, a press on it anywhere opens that. */
  const presses = $derived(!!menu && !href && !onclick && !action);
  const opener = useOpener(() => ({ label: name, menu, element: more?.querySelector('button') ?? body }));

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
  // As a line. The first one a search found is lit without anyone pointing at it, so only a hand or the keyboard brings its colours back.
  useColours(() => place !== 'page' && (over || at || kept));
  const used = $derived(as !== undefined || live && (over || at || kept || out));
  const down = $derived(as === 'held' || answer.steps > 2);
  /** On the screen or about to be. A long section has many more cards than that, and one nobody can see has no reason to step back. */
  let near = $state(false);
  const own = $props.id(), id = $derived(same ?? own), row = useRow(), aside = $derived((near || place !== 'page') && (told || (row?.at !== undefined && row.at !== id)));
  $effect(() => { const is = over || at || kept || out; untrack(() => { onpoint?.(is); row?.point(id, is); }); });
  $effect(() => () => row?.point(untrack(() => id), false));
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

  /** What is free above the name of a large one. What to do with it stands in the middle of that, never on the name. */
  let room = $state<number>();
  // Room for two panels, with their edges, or one above the other.
  let above = $state(false);
  const measureNest: Attachment<HTMLElement> = (node) => resized(() => { above = node.clientWidth < 2 * SIDE; }, node);
  /** A hand that trembles still rests. One that goes on starts over, and one that presses or has a menu open wants something else. */
  const waitsFor: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    let timer = 0, spot = { x: 0, y: 0 }, on: HTMLElement | undefined, busy = false;
    const begin = () => { clearTimeout(timer); if (!busy) timer = window.setTimeout(() => untrack(() => { if (!kept && !out) onrest?.(node, on); }), lasts.brief * 1000); };
    const under = (event: Event) => { const found = (event.target as Element).closest<HTMLElement>('button, a'); on = found?.classList.contains('open') ? undefined : found ?? undefined; };
    node.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      under(event);
      if (Math.hypot(event.clientX - spot.x, event.clientY - spot.y) < moves.drags) return;
      spot = { x: event.clientX, y: event.clientY };
      if (over) begin();
    }, { signal });
    node.addEventListener('pointerdown', () => { busy = true; clearTimeout(timer); }, { signal });
    $effect(() => { if (over || at) untrack(begin); else { busy = false; on = undefined; clearTimeout(timer); } });
    return () => { stop.abort(); clearTimeout(timer); };
  };
  // Only what is new counts, or the film would start over with every change.
  const src = $derived(large ? trailer?.src : undefined), part = $derived(trailer?.part), quiets = $derived(hushed !== undefined);
  const quietly = $derived(quiets ? focus(() => !hushed) : undefined);
  const watch: Attachment<HTMLElement> = (node) => nearScreen(node, (is) => { near = is; });
  const standing = $derived(caption === 'inside' ? raised(corners) : corners);
  const shown = $derived(placed(badges.filter(({ asks }) => !asks || used), round ? poles(standing) : standing));
  const says = $derived([name, picked && 'Selected', caption && line, ...Object.values(shown).map(({ label }) => label)].filter(Boolean).join(', '));

  /** On a circle the menu button comes up beside the badge on top, and the two stand in the middle together. So it has to know how wide that is. */
  let wide = $state(0);
  const reach: Attachment<HTMLElement> = (node) => { const stop = resized(() => { wide = node.offsetWidth; }, node); return () => { stop(); wide = 0; }; };

  /** How many steps of words the badges beside each other have dropped, because they did not fit. See `closer`. */
  let tight = $state({ top: 0, bottom: 0 });
  // by hand: those with an icon that says enough go first, then the right one, then both
  const drops = (it: CardBadge, where: Corner) => !!(it.icon || it.sign) && (it.bare === true || tight[where.startsWith('top') ? 'top' : 'bottom'] >= (it.bare === 'tight' ? 1 : where.endsWith('right') ? 2 : 3));
  const measures: Partial<Record<'top' | 'bottom', () => void>> = {};
  const fits = (side: 'top' | 'bottom', pair: (CardBadge | undefined)[]): Attachment<HTMLElement> | undefined => {
    if (!pair.some(Boolean)) return;
    return (node) => {
      const parts = [...node.children] as HTMLElement[], needs: number[] = [];
      const measure = measures[side] = () => {
        const gap = parseFloat(getComputedStyle(node).columnGap) || 0, button = side === 'top' && here && more ? more.offsetWidth + gap : 0;
        needs[tight[side]] = parts.reduce((sum, part) => sum + part.offsetWidth, gap);
        const step = closer(needs, tight[side], node.clientWidth - button);
        if (step === tight[side]) return;
        tight[side] = step;
        // A step may change nothing here, and then nothing else says to look again.
        void tick().then(() => { if (measures[side] === measure) measure(); });
      };
      const stop = resized(measure, node, ...parts);
      return () => { stop(); measures[side] = undefined; tight[side] = 0; };
    };
  };
  // The menu button that comes up takes room as well.
  $effect(() => { void here; untrack(() => measures.top?.()); });
</script>

{#snippet heads({ faces = [], of = faces.length }: CardBadge)}
  <Heads faces={faces.slice(0, of > 2 ? 1 : 2)} />
  {#if of > 2}<span class="count"><Text role="small" counts>+{of - 1}</Text></span>{/if}
{/snippet}

{#snippet badge(it: CardBadge, where: Corner)}
  {@const short = drops(it, where)}
  {@const press = it.menu ? () => show(where) : it.onclick}
  {#if it.faces?.length}
    <Surface material="clear" shape="round" size="small" nest="tight" fit label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      {@render heads(it)}
    </Surface>
  {:else if it.sign}
    <Surface material="clear" shape={short ? 'circle' : 'round'} size="small" fit={!short} leads label={press && it.label} hint={it.label} tells={{ opens: it.menu ? 'menu' : undefined, open: it.menu ? doors[where].open : undefined }} onclick={press}>
      <Shimmer on={it.lit || undefined}><Stack across gap="tight"><Sign {...it.sign} tone={it.tone} size="small" />{#if !short}<Changing text={it.label} role="small" />{/if}</Stack></Shimmer>
    </Surface>
  {:else}
    <Button size={it.large && slim ? 'normal' : 'small'} material="clear" icon={it.icon} label={it.label} bare={short} pressed={it.on} tone={it.tone} changes lit={it.lit} colour={it.colour} opens={it.menu ? 'menu' : undefined} open={it.menu ? doors[where].open : undefined} onclick={press} />
  {/if}
{/snippet}

{#snippet corner(where: Corner)}<Swap id={shown[where]?.id} what={shown[where]}>{#snippet children(it)}{@render badge(it, where)}{/snippet}</Swap>{/snippet}

{#snippet picture()}
  <div class="picture" data-lg-apart class:out class:spans data-shape={shape} {@attach spans && nest && measureNest} {@attach round && follow('--wide', () => wide || undefined, 'push')} {@attach whole} {@attach attend} {@attach watch} {@attach onrest && waitsFor}>
    <Look {shape} {large} across={spans} beside={spans && !!nest && !above} near={used && !hushed} held={down} {picked} {aside} {hushed} inside={caption === 'inside'} {name} {logo} {line} raised={large && !!leads} clears={!!action && !does && !slim} onroom={(px) => { room = px; }}>{#if drawn}{@render drawn()}{:else if large && wall?.length}<div class="wall" class:spans data-corner><Wall arts={wall} moves={over || at || kept} /><Shade edge="bottom" /></div>{:else}<Media {art} {name} {shape} {icon} across={spans} large={size === 'alone'} says={caption === 'inside' ? undefined : caption ? [...name][0] : name} />{/if}{#if src}<div class="film" data-corner><Trailer {src} {part} play={!!trailer?.play} sound={trailer?.sound} onplay={trailer?.onplay} onend={trailer?.onend} onfail={trailer?.onfail} /></div>{/if}</Look>
    {#if href}<a class="open" data-hit data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint {@attach answer.watch} aria-label={says} {href} {onclick} draggable="false"></a>
    {:else if onclick}<button class="open" data-hit type="button" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint {@attach answer.watch} aria-label={says} {onclick}></button>
    {:else if presses}<button class="open" data-hit type="button" data-corner={shape === 'circle' ? undefined : ''} data-lg-whole data-tint bind:this={body} {@attach answer.watch} aria-label={says} aria-haspopup="menu" aria-expanded={opener.open} onclick={() => opener.toggle()}></button>{/if}
    {#if near || at}<Themed pictured>
      <div class="top" class:quiets class:both={!!shown['top-left'] && !!shown['top-right']} {@attach quietly} {@attach fits('top', [shown['top-left'], shown['top-right']])}>
        <div class="corner" class:aside={round} bind:this={spots['top-left']} {@attach round && share('--aside', () => here && !!menu && !slim, 'carry', { little: true })} {@attach round && !!shown['top-left'] && reach}>{@render corner('top-left')}</div>
        {#if !round}<div class="corner aside" bind:this={spots['top-right']} {@attach share('--aside', () => here && !!menu && !slim, 'carry', { little: true })}>{@render corner('top-right')}</div>{/if}
      </div>
      <div class="bottom" class:quiets class:both={!!shown['bottom-left'] && !!shown['bottom-right']} {@attach quietly} {@attach fits('bottom', [shown['bottom-left'], shown['bottom-right']])}>
        <div class="corner" bind:this={spots['bottom-left']}>{@render corner('bottom-left')}</div>
        {#if !round}<div class="corner" bind:this={spots['bottom-right']}>{@render corner('bottom-right')}</div>{/if}
      </div>
    </Themed>{/if}
    {#if nest && place === 'page' && size !== 'small'}<Plane><div class="nest" class:above={spans && above} class:quiets inert={hushed} {@attach quietly} {@attach (node) => { node.style.setProperty('--room', spans && above && room !== undefined ? `${room}px` : '100%'); }}>{@render nest(spans && above)}</div></Plane>{/if}
    {#if large && leads && picked === undefined && (near || at)}<Plane><div class="leads" class:quiets inert={hushed} {@attach quietly}><Button material="clear" icon={leads.icon} label={leads.label} pressed={leads.pressed} href={leads.onclick ? undefined : href} onclick={leads.onclick ?? onclick} />{@render does?.()}{#if aloud}<div class="aloud">{@render aloud()}</div>{/if}</div></Plane>{/if}
    {#if made}<Themed pictured>
      <div class="controls" inert={!here || hushed || slim} {@attach focus(() => here && !hushed && !slim, 'carry', { gone })} {@attach still}>
        {#if action && !does}<div class="middle" {@attach (node) => { node.style.setProperty('--room', large && room !== undefined ? `${room}px` : '100%'); }}><Button bare size="large" material="clear" icon={action.icon} label={action.label} onclick={action.onclick} /></div>{/if}
        {#if menu}<div class="more" class:lone={!shown['top-left']} bind:this={more}><Button bare size="small" material="clear" icon="more" label={`More for ${name}`} opens="menu" open={opener.open} onclick={() => opener.toggle()} /></div>{/if}
      </div>
    </Themed>{/if}
  </div>
{/snippet}

{#if place !== 'page'}
  <!-- The same card as a line: its picture as high as a row without its gaps, its name, and what it knows without glass, since it stands on glass. -->
  {@const says = place === 'search' ? [kind, line].filter(Boolean).join(', ') : line}
  <!-- Who it is about stands last and answers by itself, over the end of the line: a button cannot hold another. -->
  {@const who = place === 'side' && picked === undefined ? all.find((where) => shown[where]?.faces?.length && shown[where]?.menu) : undefined}
  {@const known = all.flatMap((where) => (shown[where] && where !== who ? [shown[where]] : []))}
  <div class="entry" data-lg-whole {@attach attend}>
    <Surface material="line" size="row" nest label={[name, says, ...known.map(({ label }) => label)].filter(Boolean).join(', ')} tells={{ named: true }} pointed={as !== undefined} pressed={picked || undefined} {onclick}><span class="row" data-ends>
      <Look {shape} small near={used} held={down} {picked} {aside}><Media {art} {name} {shape} {icon} size="control" /></Look>
      <span class="about"><Named {name} line={says} /></span>
      <!-- Few enough to take in at a glance: one with words in the side, only signs in a search. -->
      {#each known.slice(0, who ? 1 : 2) as it, i (it.id)}<span class="know">{#if it.faces}<Heads faces={it.faces.slice(0, 2)} />{:else}{#if it.sign}<Sign {...it.sign} tone={it.tone} size="small" />{:else if it.icon}<Icon name={it.icon} size="small" on={it.on} tone={it.tone} />{/if}{#if it.bare !== true && (place === 'side' ? i === 0 : !it.icon && !it.sign)}<Text role="small">{it.label}</Text>{/if}{/if}</span>{/each}
      {#if who}<span class="know held"><span></span>{@render heads(shown[who]!)}<span></span></span>{/if}
      {#if picked}<span class="know"><Icon name="checkCircle" size="small" /></span>{/if}
    </span></Surface>
    {#if who}<div class="who" bind:this={spots[who]}><Surface material="none" shape="round" size="small" nest="tight" fit label={shown[who]!.label} hint={shown[who]!.label} tells={{ opens: 'menu', open: doors[who].open }} onclick={() => show(who)}>{@render heads(shown[who]!)}</Surface></div>{/if}
  </div>
{:else}
<div class="card" class:small={size === 'small' && place === 'page'} class:spans class:large class:alone={size === 'alone'}>
  {#if menu}<Options label={name} {menu} onopen={ask}>{@render picture()}</Options>{:else}{@render picture()}{/if}
  {#if caption && caption !== 'inside'}<Named as="p" {name} {line} {by} under center={shape === 'circle'} />{/if}
</div>
{/if}

<style>
  /* Its words start where its picture does, also in the middle of something that centres its own. */
  .card { display: grid; gap: var(--space-nest); width: max-content; pointer-events: auto; text-align: start; }
  .small { --outer-card: var(--size-dial); }
  .large { --outer-card: var(--size-panel); }
  .alone { --outer-card: var(--width-half); justify-self: center; margin-block: var(--outer-room, var(--space-gap)); }
  /* The picture has the nested gap round it on all sides, so the corners run side by side, and the row grows round it. Its words are a step further from it than that. */
  .row { --outer-height: calc(var(--height-row) - var(--space-nest)); flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-nest); }
  .about { flex: 1; min-width: 0; margin-inline-start: var(--space-tight); }
  .know { display: flex; flex: none; align-items: center; gap: var(--space-tight); }
  /* Only the room they take, with the gap on both sides: they stand over it, so they can be pressed. */
  .held { --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); visibility: hidden; }
  .who { position: absolute; inset: 0 var(--space-nest) 0 auto; display: grid; align-items: center; pointer-events: none; }
  .who > :global(*) { pointer-events: auto; }
  .entry { position: relative; --corner: var(--outer-corner, var(--radius)); pointer-events: auto; border-radius: var(--corner); }
  .picture { --in: var(--space-nest); position: relative; width: max-content; }
  /* No corners, so a badge stands in the middle on top and in the foot, far enough in for its ends to stay clear of the round edge. */
  .picture[data-shape='circle'] { --in: var(--space-gap); --wide: 0px; }
  [data-shape='circle'] > :is(.top, .bottom) { justify-content: center; }
  .open { --corner: var(--outer-corner, var(--radius)); --side: var(--outer-card, var(--size-card)); }
  [data-shape='circle'] > .open { border-radius: var(--radius-round); }
  .top, .bottom, .controls { position: absolute; pointer-events: none; }
  .top, .bottom { left: var(--in); right: var(--in); display: flex; justify-content: space-between; }
  .both { gap: var(--space-tight); }
  .top { top: var(--in); }
  .bottom { bottom: var(--in); align-items: end; }
  .corner { flex: none; }
  /* What is only said is not in the way of what is under it. */
  .corner :global(.coastal-surface:not([data-press])) { pointer-events: none; }
  /* Makes room for the button that comes up beside it. */
  .aside { --aside: 0; translate: calc(var(--aside) * -1 * (var(--size-control) - var(--space-nest))); }
  [data-shape='circle'] .aside { translate: calc(var(--aside) * (var(--size-control) - var(--space-nest)) / -2); }
  .controls { inset: 0; opacity: 0; visibility: hidden; }
  .leads { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: flex; align-items: center; gap: var(--space-tight); pointer-events: none; }
  .leads > :global(*) { pointer-events: auto; }
  /* As wide as what it stands in. What is nested stands at its far end, from its foot up, a panel wide and never over the name. */
  .card.spans, .picture.spans { width: 100%; }
  .nest { --room: 100%; position: absolute; inset: var(--in); container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); align-content: end; justify-items: start; pointer-events: none; }
  .spans .nest { inset: var(--space-gap) var(--space-gap) auto auto; width: var(--size-panel); max-width: calc(100% - 2 * var(--space-gap)); height: calc(var(--room) - 2 * var(--space-gap)); }
  /* At the far end, however wide it is, so it is as far from that side on every card. */
  .spans .nest:not(.above) { justify-items: end; }
  .nest > :global(*) { pointer-events: auto; }
  /* As large as a picture there would be. */
  .wall { --corner: var(--radius); --side: var(--outer-card, var(--size-card)); position: relative; height: var(--side); overflow: hidden; }
  .wall:not(.spans) { aspect-ratio: var(--shape-wide); max-width: var(--width-page); }
  .wall.spans { width: 100%; }
  .aloud { margin-inline-start: auto; }
  .quiets { opacity: 0; visibility: hidden; }
  .film { --corner: var(--radius); --side: var(--outer-card, var(--size-card)); position: absolute; inset: 0; overflow: clip; pointer-events: none; }
  .out { visibility: hidden; }
  /* The keyboard stays on it, or it would hear that someone went on. */
  .out .open { visibility: visible; opacity: 0; }
  .middle { --room: 100%; position: absolute; inset: 0; height: var(--room); display: grid; place-content: center; }
  .more { position: absolute; top: var(--in); right: var(--in); }
  [data-shape='circle'] .more { right: auto; left: calc((100% + var(--wide) + var(--space-gap) + var(--space-nest) - var(--size-control)) / 2); }
  [data-shape='circle'] .lone { left: calc((100% + var(--space-gap) - var(--size-control)) / 2); }
  .count { margin-inline-end: var(--space-tight); }
</style>
