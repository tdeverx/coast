<!--
  A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns:
  its picture, its trailer without a sound, its picture once more, and on to the next. That one slides over it as a layer, and a hand can hold it on the way.
  It waits while it is out of sight, while something has the whole screen or covers it, while a side is open, and while someone is at it.
  It also stands further down between the rows, across the whole page. A few of them in a row are large `Card`s.
-->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Arrow from '../elements/Arrow.svelte';
  import Avatar from '../elements/Avatar.svelte';
  import Button from '../elements/Button.svelte';
  import Cover from '../elements/Cover.svelte';
  import { firstOf, missed } from '../elements/missing';
  import Link from '../elements/Link.svelte';
  import Options from '../elements/Options.svelte';
  import Text from '../elements/Text.svelte';
  import Title from '../elements/Title.svelte';
  import Trailer from '../elements/Trailer.svelte';
  import Waiting from '../elements/Waiting.svelte';
  import Wall from '../elements/Wall.svelte';
  import { useAnswer } from '../materials/answer.svelte';
  import Blurred from '../materials/Blurred.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { nearScreen } from '../materials/near';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { softened } from '../materials/softer';
  import Material from '../materials/liquid-glass/Material.svelte';
  import { blurs, drawn, letting, onPicture } from '../materials/materials';
  import Plane from '../materials/Plane.svelte';
  import { under } from '../materials/under';
  import Shade from '../materials/Shade.svelte';
  import Soft from '../materials/Soft.svelte';
  import Sky from '../effects/Sky.svelte';
  import Swap from '../materials/Swap.svelte';
  import { lasts } from '../tokens/hands';
  import { useAside } from './aside.svelte';
  import { useDialogs } from './dialogs.svelte';
  import { factSays, type Featured } from './featured';
  import { useAnyMenu } from './menus.svelte';
  import { useWithin } from './within';
  import { takeTurn, type Phase } from './turn';
  import { layered, turning } from './turning.svelte';

  let { titles, shown = $bindable(0), place = 'top', covered = false, silent = false, full = false, hold = lasts.glance, menu: offers, onopen, onplace, actions, row }: {
    /** What it shows. With more than one they take turns, in this order. */
    titles: Featured[];
    /** Which of them, counted from 0. */
    shown?: number;
    /** On top of the page, or between its rows. `across` runs to both edges of the page and is for one title. Between the rows only pictures are shown, no trailers. */
    place?: 'top' | 'across';
    /** Something else lies over it or plays on it, like a card that has grown. Everything in it waits. What has the whole screen it sees by itself. */
    covered?: boolean;
    /** Something else is heard, like a film in the small player. Its trailers have no sound for as long. */
    silent?: boolean;
    /** As high as the screen, for a page that has nothing under it, like one that did not load. */
    full?: boolean;
    /** How long a picture stays, before its trailer and after it, in seconds. */
    hold?: number;
    /** `Cell`s, on a right click or a long press. The same ones as behind the More button in `actions`. */
    menu?: Snippet;
    /** What a press anywhere on it does, for one between the rows. The same as its main button. */
    onopen?: (title: Featured) => void;
    /** Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. */
    onplace?: (id: string, seconds: number) => void;
    /** The `Button`s for a title: the main one first, on clear glass, then icons without glass. */
    actions?: Snippet<[title: Featured]>;
    /** A row of its own at its foot, on the same picture: a `Section` with `Card`s, for context, like what is in a collection. For `across`, which grows by it. */
    row?: Snippet;
  } = $props();
  const link = useLink(), menu = useAnyMenu(), dialogs = useDialogs(), motion = useMotion(), side = useAside(), within = !!useWithin();
  const title = $derived(titles[Math.min(shown, titles.length - 1)]);

  // One between the rows runs off both sides of the page and has no edge to lift by, so it stays as it is, and only what is on it answers.
  const top = $derived(place === 'top'), pressed = $derived(!top && !!onopen);
  const answer = useAnswer(() => pressed, () => false);
  let over = $state(false), near = $state(false);
  /** Glass costs for as long as it is there, so further down it only is when it is about to be seen. */
  const made = $derived(top || near);
  /** Hears how far the blur under the words goes on past the picture, see `drawn`. */
  let spill = $state(0);
  const past = (node: HTMLElement) => resized(() => { spill = parseFloat(getComputedStyle(node).getPropertyValue('--over')) || 0; }, node);
  const { dark } = onPicture;
  /** by hand: the shade a layer throws on the one under it, as in the concept Taylor picked */
  const EDGE = [[0, 0.55], [0.15, 0.35], [0.35, 0.18], [0.65, 0.05], [1, 0]] as const;
  const attend: Attachment<HTMLElement> = (node) => { const past = pointed(node, (is) => { over = is; }), gone = nearScreen(node, (is) => { near = is; }); return () => { past(); gone(); }; };

  /** The pointer is on it, for a wall that scrolls meanwhile. */
  let at = $state(false);
  let narrow = $state(false), insight = $state(false), front = $state(true), hidden = $state(false), keyed = $state(false), still = $state(link.still);
  /** Stopped by hand, or let go by hand although the person asked for less movement. */
  let stopped = $state(false), asked = $state(false), sound = $state(false);
  let phase = $state<Phase>('picture'), broken = $state<string[]>([]), failed = $state<string[]>([]);
  let turn = $state.raw<ReturnType<typeof takeTurn>>();
  const loud = $derived(sound && !silent);
  const here = $derived(insight && front && !hidden && !covered && !side.near && (!still || asked));
  const paused = $derived(stopped || (still && !asked) || phase === 'done');
  const artsOf = (one?: Featured) => (typeof one?.art === 'string' ? [one.art] : one?.art ?? []);
  /** The first of its pictures that is not known to be missing. `broken` is read so that one that fails here moves it on. */
  const artOf = (one: Featured) => { void broken.length; const all = one.sky || one.wall || one.cover ? [] : artsOf(one); return all[firstOf(all)]; };
  const trailer = $derived(top && title && !failed.includes(title.id) ? title.trailer : undefined);
  const any = $derived(top && titles.some((one) => one.trailer)), scenic = $derived(titles.some((one) => artsOf(one).length || one.sky || one.wall || one.cover));
  /** The line beside the buttons is there for every title or for none, so the buttons never move. */
  const aside = $derived(titles.length > 1 || any || titles.some((one) => one.note));

  // The one that counts, and one that is still on its way out.
  let loaded = $state.raw<Featured[]>([]);
  const visible = new Set<string>();
  const drop = (id: string) => { visible.delete(id); loaded = loaded.filter((one) => one.id !== id); };
  $effect(() => {
    const now = title, wanted = !!trailer?.src && here && (phase === 'picture' || phase === 'trailer');
    untrack(() => {
      const kept = loaded.filter((one) => one.id === now?.id || visible.has(one.id)).map((one) => (one.id === now?.id ? now : one));
      loaded = wanted && !kept.some((one) => one.id === now.id) ? [...kept, now] : kept;
    });
  });

  // One turn for one title. The same title with something new about it goes on.
  const which = $derived(title?.id);
  $effect(() => {
    if (which === undefined) return;
    phase = 'picture';
    const mine = takeTurn({ hold: untrack(() => hold) * 1000, trailer: () => !!(trailer?.src || trailer?.wait), phase: (now) => (phase = now), next: () => void step(1) });
    turn = mine;
    return () => mine.end();
  });
  $effect(() => turn?.running(here && !turns.going && !stopped && !keyed && !(menu() || !!dialogs?.top)));
  $effect(() => { if (phase === 'trailer' && !trailer?.src && !trailer?.wait) turn?.ended(); });

  // Two layers that take turns to be the one that counts, so nothing of the one that comes is made anew once it is there.
  let sheet = $state(0), header = $state<HTMLElement>();
  const after = (by: number, from = shown) => (from + by + titles.length) % titles.length;
  const turns = turning({
    link, many: () => titles.length, shown: () => shown, step: (by) => void step(by), draw,
    ready: (to) => { void warm(titles[to]!); return warmed.has(titles[to]!.id) && !(menu() || !!dialogs?.top); },
    begin: () => void tick().then(() => turns.write()),
    land: (to) => { const same = titles[to]?.id === title?.id; loaded = []; visible.clear(); if (!same) sheet = 1 - sheet; shown = to; },
  });
  const coming = $derived(turns.going && titles[turns.going.to]), close = $derived(coming && turns.past ? coming : title);
  const on = (i: number) => (i === sheet ? title : coming);
  // What it was on the way to is gone, or someone else has put another one there.
  let was: { going: typeof turns.going; ids: string } | undefined;
  $effect(() => {
    const { going } = turns, ids = `${title?.id} ${coming?.id}`, other = !!going && (!coming || (was?.going === going && was.ids !== ids));
    was = going && { going, ids };
    if (other) untrack(() => turns.drop());
  });
  /** Puts both layers where they are at this share of the way. */
  function draw(share: number, way: 1 | -1) {
    if (!header) return;
    const now = layered(share, way), wide = header.clientWidth, far = (by: number) => `${(by * 100).toFixed(3)}%`;
    for (const one of header.querySelectorAll<HTMLElement>('[data-layer]')) {
      const { style } = one, next = one.dataset.comes !== undefined;
      if (one.dataset.layer === 'words') { style.translate = `${((next ? now.edge : now.back) * wide).toFixed(2)}px`; style.opacity = (next ? now.next : now.old).toFixed(4); continue; }
      style.translate = far(next ? now.edge : now.back);
      (one.querySelector('.in') as HTMLElement).style.translate = next ? far(now.held) : '';
      style.opacity = next ? '' : now.dims.toFixed(4);
      const edge = one.querySelector<HTMLElement>('.edge'); if (edge) edge.style.opacity = now.shade.toFixed(4);
    }
  }
  /** As it stands when nothing is on its way. */
  const rests: Attachment<HTMLElement> = (node) => { if (!turns.going) { node.style.translate = node.style.opacity = ''; const inside = node.querySelector<HTMLElement>('.in'); if (inside) inside.style.translate = ''; } };

  /** Its pictures can be drawn at once. */
  const warmed = new Set<string>();
  const warm = async (one: Featured) => {
    await Promise.all([artsOf(one)[firstOf(artsOf(one))], one.logo].filter((src) => src !== undefined).map((src) => { const image = new Image(); image.src = src; return image.decode().catch(() => {}); }));
    warmed.add(one.id);
  };
  // The ones on both sides, so a hand finds them there.
  $effect(() => { if (here && titles.length > 1) for (const by of [1, -1]) { const one = titles[after(by)]!; if (!untrack(() => warmed.has(one.id))) void warm(one); } });

  // A menu or the keyboard keeps its title until it is let go.
  let later = 0, leaving = 0, asks = 0;
  async function step(by: number) {
    if (titles.length < 2) return;
    if ((menu() || !!dialogs?.top)) { later = by; return; }
    if (turns.going) return turns.go(by);
    // Pressed again before the first one came: both count.
    const mine = ++leaving, all = (asks += by), first = titles[after(Math.sign(all))];
    // The next one only comes when its pictures can be drawn at once.
    if (first && !warmed.has(first.id)) await warm(first);
    if (mine !== leaving) return;
    asks = 0;
    if (!all) return;
    if ((menu() || !!dialogs?.top)) later = all; else if (link.still) shown = after(all % titles.length); else for (let i = Math.abs(all); i; i--) turns.go(Math.sign(all));
  }
  // Opened on the way, it keeps the one it was opened on.
  $effect(() => { if (menu() || !!dialogs?.top) untrack(() => turns.keeps()); });
  $effect(() => { if (!(menu() || !!dialogs?.top) && later) { const by = later; later = 0; untrack(() => void step(by)); } });
  $effect(() => () => { leaving++; });

  function flip() {
    if (!paused) return void (stopped = true);
    stopped = false; asked = true;
    if (phase === 'done') turn?.again();
  }

  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, calm = matchMedia('(prefers-reduced-motion: reduce)');
    // by hand: less of it in sight and nobody is looking at it
    const sight = new IntersectionObserver((entries) => { const last = entries.at(-1)!; insight = last.isIntersecting && last.intersectionRatio >= 0.3; }, { threshold: [0, 0.3] });
    const size = resized(() => { const style = getComputedStyle(node); narrow = node.clientWidth < 2 * parseFloat(style.getPropertyValue('--size-panel')) + parseFloat(style.getPropertyValue('--space-section')); }, node);
    sight.observe(node);
    const stage = under(node, (is) => { hidden = is; });
    const look = () => { front = !document.hidden; };
    look();
    document.addEventListener('visibilitychange', look, { signal });
    calm.addEventListener('change', () => { still = calm.matches; asked = false; }, { signal });
    // Someone who got here with the keyboard has the time to press something.
    node.addEventListener('focusin', (event) => { keyed = (event.target as Element).matches(':focus-visible'); }, { signal });
    // A button that goes away while it has the keyboard says so in the middle of being taken down, so this waits for that.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!node.contains(document.activeElement)) keyed = false; }), { signal });
    return () => { stop.abort(); sight.disconnect(); stage(); size(); };
  };
  /** How high the row in it is. */
  const holds: Attachment<HTMLElement> = (node) => {
    const on = node.closest('header')!, stop = resized(() => on.style.setProperty('--more', `${node.offsetHeight}px`), node);
    return () => { stop(); on.style.removeProperty('--more'); };
  };
  /** Of the facts only the first line is there. What fell off it is not reached by keyboard either. */
  const fits = (_: Featured['facts']): Attachment<HTMLElement> => (node) => resized(() => { for (const one of node.children) (one as HTMLElement).inert = (one as HTMLElement).offsetTop >= node.offsetTop + node.offsetHeight; }, node);
  const focus = (at?: string): Attachment<HTMLImageElement> => (node) => { if (at) node.style.objectPosition = at; };
</script>

{#snippet wide(up: 'to top' | 'to bottom', along: 'to right' | 'to left')}
  <div class="dark" class:over={up === 'to bottom'} style:background={letting(up, dark.wide.start)}></div>
  <div class="dark" class:over={up === 'to bottom'} style:background={letting(up, dark.wide.middle)} style:mask-image={letting(along, dark.across.middle)}></div>
  <div class="dark" class:over={up === 'to bottom'} style:background={letting(up, dark.wide.end)} style:mask-image={letting(along, dark.across.end)}></div>
{/snippet}

{#snippet veil()}
  {#if made}
  <!-- The blur and the dark the words stand on, as in Everyday Coast's hero. Under the words the picture keeps its light, loses its detail and ends in a sharp edge. On the other side it runs into the page. -->
  <div class="veil">
    {#if scenic}<div class="haze" {@attach past}>{#if blurs.none || !blurs.progressive}<div class="veiled">{#if blurs.none}<Shade edge={narrow ? 'bottom' : 'left'} />{:else}<Soft edge={narrow ? 'bottom' : 'left'} words />{/if}</div>{:else}<Material class="coastal-veil" options={drawn('blur', narrow ? 'bottom' : 'left', undefined, undefined, 1, { words: true, over: spill })} />{/if}</div>{/if}
    <!-- Over the blur, on a sheet of its own, or the blur would show the dark a second time. -->
    <Plane>
      {#if !scenic}<div class="dark" style:background={letting('to top', dark.none)}></div>
      {:else if narrow}<div class="dark" style:background={letting('to top', dark.foot)}></div>
      {:else}
        {@render wide('to top', 'to right')}
        <!-- Between the rows the page goes on over it too: the same dark, turned around. -->
        {#if !top}{@render wide('to bottom', 'to left')}{/if}
      {/if}
    </Plane>
  </div>
  {/if}
{/snippet}

{#snippet scene()}
  <div class="scene">
  <!-- Under the blur and the dark, all of it only to look at. A picture is told it may wait before it is told where it is: Safari's engine starts on the address at once. -->
  <div class="world" aria-hidden="true">
    {#each [0, 1] as i (i)}{@const one = on(i)}{#if one}{@const mine = i === sheet}{@const art = artOf(one)}
    <div class="sheet" class:comes={!mine} data-layer="picture" data-comes={mine ? undefined : ''} {@attach rests}>
      <div class="cut"><div class="in">
        <Swap id={one.id} what={art || one.sky || one.wall || one.cover ? undefined : one} by="fade">{#snippet children(one)}<Shade glow={one.tint ?? 'var(--info)'} />{/snippet}</Swap>
        <div class="sky"><Swap id={one.sky ? 'sky' : one.wall || one.cover ? one.id : one.sealed ? `sealed ${art}` : art} what={art || one.sky || one.wall || one.cover ? { ...one, art } : undefined} by="fade">{#snippet children(one)}{#if one.sky}<Sky weather={one.sky} moves={!side.near} />{:else if one.wall}<Wall arts={one.wall} moves={at && here} />{:else if one.cover}<Blurred art={one.cover.art} hides /><Shade />{:else if one.sealed}<Blurred art={one.art!} hides />{:else}<img data-cover="out" loading={top ? undefined : 'lazy'} decoding="async" src={one.art} alt="" draggable="false" onerror={({ currentTarget }) => { const src = currentTarget.getAttribute('src')!; missed(src); broken = [...broken, src]; }} {@attach focus(one.focus)} {@attach softened} />{/if}{/snippet}</Swap></div>
        {#if mine}{#each loaded as one (one.id)}
          {@const mine = one.id === title.id}
          <Trailer src={one.trailer!.src!} part={one.trailer!.part} wait={one.trailer!.wait} from={one.trailer!.from} sound={loud} play={mine && phase === 'trailer' && here && !stopped && !turns.going} stays={mine && phase === 'trailer' && (!!turns.going || (!stopped && side.near && !side.there))}
            onplay={() => { visible.add(one.id); if (mine) turn?.playing(); }} onend={() => { if (mine) turn?.ended(); }} onfail={() => { failed = [...failed, one.id]; drop(one.id); }}
            onplace={(seconds) => onplace?.(one.id, seconds)} ongone={() => { visible.delete(one.id); if (one.id !== title.id || phase === 'after' || phase === 'done') drop(one.id); }} />
        {/each}{/if}
      </div></div>
      {#if !mine}<div class="edge" class:left={turns.going!.way < 0} style:background={letting(turns.going!.way > 0 ? 'to left' : 'to right', EDGE)}></div>{/if}
    </div>
    {/if}{/each}
  </div>
  {@render veil()}
  </div>
{/snippet}

{#snippet body()}
<header class:narrow class:within class:railed={side.rail && !within} data-place={place} class:swiped={titles.length > 1} class:going={!!turns.going} bind:this={header} aria-label={close!.name} {@attach watch} {@attach turns.watch} {@attach (node) => pointed(node, (is) => { at = is; })} {@attach !top && attend} {@attach motion.share('--full', () => full, 'refocus')}>
  {@render scene()}
  <Plane>
  {#if titles.some((one) => one.cover)}<div class="stands">{#each [0, 1] as i (i)}{@const one = on(i)}{#if one}<div class="layer" data-layer="words" data-comes={i === sheet ? undefined : ''} inert={i !== sheet} {@attach rests}><Swap id={one.id} what={one.cover}>{#snippet children(one)}<div class="cover" class:disc={one.as === 'record'}><Cover {...one} /></div>{/snippet}</Swap></div>{/if}{/each}</div>{/if}
  {#if pressed}<button class="open" data-hit type="button" data-lg-whole data-answer={Math.max(answer.steps, Number(over))} {@attach answer.watch} aria-label={title!.name} tabindex={actions ? -1 : undefined} onclick={() => onopen!(title!)}></button>{/if}
  <div class="on">
    <div class="says">{#each [0, 1] as i (i)}{@const one = on(i)}{#if one}<div class="layer" data-layer="words" data-comes={i === sheet ? undefined : ''} inert={i !== sheet} {@attach rests}><Swap id={one.id} what={one}>{#snippet children(one)}
      <div class="words">
        {#if one.loading}<Waiting as="words" label={one.name} />{:else}
        {#if one.face}<div class="face"><Avatar size="fill" {...one.face} /></div>{/if}
        {#if typeof one.path === 'string'}{#if one.path}<div class="path"><Text as="p" quiet>{one.path}</Text></div>{/if}{:else if one.path?.length}<p class="path parts">{#each one.path as part (factSays(part))}<span>{#if typeof part === 'string'}<Text quiet>{part}</Text>{:else}<Link {...part} bare />{/if}</span>{' '}{/each}</p>{/if}
        <Title name={one.name} logo={one.logo} reads={!!one.wall} as={top ? 'h1' : 'h2'} />
        {#if one.part}<Text as="p" role="title" lines={2}>{one.part}</Text>{/if}
        {#if one.facts?.length}<div class="facts" {@attach fits(one.facts)}>{#each one.facts as fact (factSays(fact))}{#if typeof fact === 'string'}<Text quiet>{fact}</Text>{:else}<Link {...fact} bare />{/if}{/each}</div>{/if}
        {#if one.story && (!narrow || one.sky)}<div class="story"><Text as="p" role="read" lines={2}>{one.story}</Text></div>{/if}
        {/if}
      </div>
    {/snippet}</Swap></div>{/if}{/each}</div>
    <div class="does">
      {#if close!.loading}<div class="can"><Waiting as="buttons" label={close!.name} /></div>{:else if actions}<div class="can">{#if made}{@render actions(close!)}{/if}</div>{/if}
      {#if aside}<div class="aside">
      <div class="note"><Swap id={close!.note && close!.id} what={close!.note}>{#snippet children(note)}<Text lines={2}>{note}</Text>{/snippet}</Swap></div>
      {#if titles.length > 1 || any}
        <!-- A side comes in over them, and its words would stand on top of theirs. -->
        <div class="turns" inert={side.near} {@attach motion.focus(() => !side.near)}>
          {#if titles.length > 1}<Arrow way="back" label="Previous" onclick={() => void step(-1)} />{/if}
          <Button bare material="none" icon="pause" label="Pause" pressed={paused} whenOn={{ icon: 'play', label: 'Play' }} onclick={flip} />
          {#if any}<Button bare material="none" icon="muted" label="Sound" pressed={loud} whenOn={{ icon: 'volume', label: 'Mute' }} disabled={!trailer || silent} onclick={() => (sound = !sound)} />{/if}
          {#if titles.length > 1}<Arrow way="on" label="Next" onclick={() => void step(1)} />{/if}
        </div>
      {/if}
      </div>{/if}
    </div>
  </div>
  {#if row && place === 'across'}<div class="more" {@attach holds}>{@render row()}</div>{/if}</Plane>
</header>
{/snippet}

{#if title}{#if offers}<Options label={title.name} menu={offers}>{@render body()}</Options>{:else}{@render body()}{/if}{/if}

<style>
  header { --copy: var(--width-read); --more: 0px; --full: 0; --room: 100svh; position: relative; height: calc(var(--size-hero) + max(0px, var(--room) - var(--size-hero)) * var(--full)); }
  /* On a card it is as high as that at most. */
  .within { --room: 100cqh; }
  [data-place='across'] { height: calc(var(--width-name) + var(--more)); }
  .scene { position: absolute; inset: 0; }
  /* It goes on past the side of the screen where the blur is, so the blur has something real to blur there. */
  .world { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); overflow: hidden; isolation: isolate; }
  .sheet, .cut, .in, .sky { position: absolute; inset: 0; }
  /* The one that comes lies over the other. What of its picture is past its edge isn't there. */
  .comes { z-index: 1; }
  .comes > .cut { overflow: hidden; }
  /* by hand: as far as the shade of a layer reaches */
  .edge { position: absolute; inset: 0 100% 0 auto; width: calc(var(--size-hero) * 0.5); }
  .edge.left { inset: 0 auto 0 100%; }
  /* A hand goes sideways over it, and the page still scrolls under the same finger. */
  .swiped { touch-action: pan-y; -webkit-user-select: none; user-select: none; }
  .going .on, .going .stands { overflow-x: clip; }
  .on { position: absolute; inset: 0 0 var(--more); display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-edge); padding: var(--space-edge) var(--space-edge) calc(var(--space-edge) + var(--full) * var(--outer-foot, 0px)); pointer-events: none; }
  /* As far from the foot as from the sides, and from the buttons, which keep that themselves. */
  .more { position: absolute; inset: auto 0 0; padding-block-end: var(--space-edge); pointer-events: auto; }
  /* Clear of a `Rail`, which the picture goes on under. */
  .railed .on { padding-inline-end: calc(2 * var(--space-edge) + var(--size-control)); }
  .says { min-height: 0; }
  .says, .stands { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
  .layer { grid-area: 1 / 1; min-width: 0; }
  .words { display: grid; align-content: end; gap: var(--space-gap); height: 100%; max-width: var(--copy); pointer-events: auto; }
  /* What is under the words and between the buttons is pressed. */
  .open ~ .on :is(.words, .does) { pointer-events: none; }
  .open ~ .on .can > :global(*) { pointer-events: auto; }
  /* A cover stands in what the words leave free, in the middle of it, or over them where that is too narrow. by hand: how much of the hero that is, and room for a book to turn */
  .stands { position: absolute; inset: var(--space-section) 0 calc(var(--more) + var(--space-section)) calc(100% * 0.56); overflow-x: clip; pointer-events: auto; } /* by hand: as said above */
  .cover { --tall: calc(var(--size-hero) - 4 * var(--space-section)); display: grid; place-items: center; height: var(--tall); } /* by hand: clear of the bar and of the row under it */
  .disc { margin-inline-end: calc(var(--tall) * 0.3); } /* by hand: what comes out of a sleeve needs room */
  [data-place='across'] .cover { --tall: calc(var(--width-name) - 2 * var(--space-section)); }
  .narrow .stands { inset: calc(var(--outer-head, 0px) + 2 * var(--space-edge) + var(--size-control)) 0 auto; }
  .narrow .cover { --tall: calc(var(--size-hero) * 0.42); } /* by hand: as said above */
  .face { width: var(--size-dial); height: var(--size-dial); }
  .narrow .words { gap: var(--space-nest); }
  /* Over what glows round a logo. What stands under the logo is over that by itself. */
  .path { position: relative; margin: 0; font: var(--text-body); }
  /* As far apart as the facts under the name. */
  .parts { display: flex; flex-wrap: wrap; column-gap: var(--space-gap); }
  .path > span { display: inline-flex; max-width: 100%; }
  /* One line, and whatever would start a second one is not there. The room round it is only for a press beside the words. */
  .facts { display: flex; flex-wrap: wrap; gap: var(--space-gap); font: var(--text-body); height: 1lh; box-sizing: content-box; margin-block: calc(-1 * var(--space-tight)); padding-block: var(--space-tight); overflow: hidden; }
  .facts > :global(*) { white-space: nowrap; }
  .story { text-wrap: pretty; }
  /* Always as high, whatever the note says: beside the buttons, or on a line of its own where that is too narrow. */
  .does, .can, .aside, .turns { display: flex; align-items: center; gap: var(--space-gap); min-height: var(--size-control); }
  .does { pointer-events: auto; }
  .can, .turns { flex: none; }
  .turns[inert] { opacity: 0; visibility: hidden; }
  .aside, .note { flex: 1; min-width: 0; }
  .narrow .does { flex-direction: column; align-items: stretch; }
  /* Closer together on a phone, so the first one keeps room for its word. */
  .narrow .can { gap: var(--space-nest); }
  .narrow .aside { flex: none; }
  /* The blur goes on past the left of the picture by a section's space, and so does the picture, so there is something real to blur there. */
  .veil { position: absolute; inset: 0 0 0 calc(-1 * var(--space-section)); pointer-events: none; }
  /* by hand: as far as the words of a hero reach, measured from Everyday Coast */
  .haze { --over: var(--space-section); position: absolute; inset: 0 auto 0 0; width: calc((100% - var(--space-section)) * 0.6 + var(--space-section)); }
  /* by hand: the same, on a phone */
  .narrow .haze { --over: 0px; inset: auto 0 0; width: 100%; height: calc(100% * 0.52); }
  /* The dark or the plain blur in its place: all of its curve is in sight, so it leaves out what is past the screen. */
  .veiled { position: absolute; inset: 0 0 0 var(--over); }
  .narrow .veiled { inset: 0; }
  .haze > :global(.coastal-veil) { width: 100%; height: 100%; }
  /* It goes on a little under the picture, or a blur over both picks up a line of light where they end together. */
  .dark { position: absolute; inset: 0 0 calc(-1 * var(--space-nest)) var(--space-section); }
  .dark.over { inset-block: calc(-1 * var(--space-nest)) 0; }
</style>
