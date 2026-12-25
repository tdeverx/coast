<!--
  A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it.
  No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass that grows out from behind it to the left, and goes along from one to the next. The picture itself never moves: it is the right end of it.
  Pressed, that same glass grows on into the page of it, beside the strip. It goes back behind what it came from.
  Someone's picture goes over into their page, and what closes that stands in its place until it is back.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Avatar from '../elements/Avatar.svelte';
  import Dot from '../elements/Dot.svelte';
  import Badge from '../elements/Badge.svelte';
  import Icon from '../elements/Icon.svelte';
  import Note from '../elements/Note.svelte';
  import Ring from '../elements/Ring.svelte';
  import Surface from '../elements/Surface.svelte';
  import Button from '../elements/Button.svelte';
  import Link from '../elements/Link.svelte';
  import Text from '../elements/Text.svelte';
  import { called, reads, type Face, type NoteContent } from '../elements/note';
  import { useMotion } from '../materials/linked.svelte';
  import Fade from '../materials/Fade.svelte';
  import { runsOutBlurred } from '../materials/materials';
  import Plane from '../materials/Plane.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Swap from '../materials/Swap.svelte';
  import { useAside } from './aside.svelte';
  import { handKeys } from './keyboard';
  import Edge from './Edge.svelte';
  import Goes from './Goes.svelte';
  import Lazy from './Lazy.svelte';
  import type { SidePage } from './Side.svelte';
  let { label, there = true, open = false, notes, foot = [], last, page, from, back, onclose }: {
    /** For a screen reader. */
    label: string;
    /** It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. */
    there?: boolean;
    /** The side it belongs to is open and has its place. */
    open?: boolean;
    /** The ones it is about, like friends. As many as there are: they scroll, and only those in sight exist. */
    notes: NoteContent[];
    /** The few that stay put at the foot. */
    foot?: NoteContent[];
    /** Stands in a pill of its own under all of that, like the `Pill` on top: its icon, and how much is new. */
    last?: NoteContent;
    /** What was pressed, to use right there beside the strip, while everything else stays as it is. The `open` of a note brings it. Another one takes its place in the same glass. */
    page?: SidePage;
    /** The `id` of the one on the strip that the page is of. It stands next to that. */
    from?: string;
    /** The way back, for a page that came out of another. Only such a page has its title over it: what the first one is about stands right beside it. */
    back?: () => void;
    /** Someone wants the page gone: a press beside it, or Escape. */
    onclose?: () => void;
  } = $props();
  const { deepen, focus, follow, share } = useMotion(), aside = useAside();
  const runs = $derived(Number(!runsOutBlurred()));
  const shown = $derived(there && !open);
  $effect(() => { aside.page = shown && !!page; return () => { aside.page = false; }; });
  $effect(() => { aside.rail = there; return () => { aside.rail = false; }; });

  /** What someone points at, or is on with the keyboard, and where that is. */
  let at = $state.raw<{ id: string; node: HTMLElement }>(), root = $state<HTMLElement>(), few = $state<HTMLElement>();
  const said = $derived([...notes, ...foot, ...(last ? [last] : [])].find(({ id }) => id === at?.id));
  // The strip shows the face or the icon already, and a pill its number. What it says is only the words.
  const words = (note: NoteContent): NoteContent => ({ ...note, sign: undefined, actions: undefined, open: undefined, news: note === last ? undefined : note.news });
  type Now = { id: string; note?: NoteContent; page?: SidePage; /** It came out of another, so it says what it is. */ deep?: boolean };
  /** The page goes before what is pointed at, so nothing changes under whoever is using it. */
  const now = $derived<Now | undefined>(page ? { id: `page ${page.id}`, page, deep: !!back } : said && { id: reads(words(said)), note: words(said) });
  const puts = (id?: string) => id !== undefined && (last?.id === id || foot.some((note) => note.id === id));
  /** Where each of them stands, for as long as it exists. */
  const nodes = new Map<string, HTMLElement>();
  const px = (node: Element, name: string) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;

  /** Whose picture is over in their page, or on its way there or back. */
  class Out {
    out = $state(false);
    readonly id: string;
    readonly face: Face;
    page: HTMLElement;
    constructor(id: string, face: Face, page: HTMLElement) { this.id = id; this.face = face; this.page = page; }
    from = () => nodes.get(this.id)?.querySelector<HTMLElement>('.avatar');
    /** The one that counts, when what it stands in is just changing. */
    to = () => { const all = [...this.page.querySelectorAll<HTMLElement>('.avatar')].filter((one) => one.dataset.who === this.face.name); return all.find((one) => !one.closest('.slot[inert]')) ?? all[0]; };
    back = () => { outs = outs.filter((one) => one !== this); };
  }
  let outs = $state.raw<Out[]>([]);
  $effect(() => { for (const one of outs) one.out = shown && !!page && from === one.id; });
  /** Their page is there. If they are in it, that is their picture from the strip. */
  const lands: Attachment<HTMLElement> = (node) => {
    const id = untrack(() => from), face = untrack(() => notes.find((note) => note.id === id)?.faces?.[0]);
    if (id && face) void tick().then(() => {
      const had = outs.find((one) => one.id === id), one = had ?? new Out(id, face, node);
      if (!node.isConnected) return;
      const before = one.page;
      one.page = node;
      if (!one.to()) one.page = before; else if (!had) outs = [...outs, one];
    });
  };

  /**
   * The one piece of glass. It only exists while it can be seen: made as small as nothing behind what it is about, and from there it grows.
   * There are two, because what scrolls stands under the blur at both ends and what stays put over it, and it is always right behind what it is about.
   */
  class Says {
    readonly puts: boolean;
    made = $state(false); ready = $state(false); here = $state(false);
    shown = $state.raw<Now>();
    x = $state<number>(); y = $state<number>();
    /** How high its page is, and how high what it is about. */
    high = $state(0); tall = $state(0);
    /** On its way between the two, so there is less of the glass than of the page. */
    moves = $state(false);
    /** There is more of its page than fits, and which way. */
    long = $state(false); up = $state(false); down = $state(false); head = $state(0);
    /** How much of its page runs out there, on the way from none to all of it. */
    above = $state(0); below = $state(0);
    box = $state<HTMLElement>();
    /** The one it came out from behind, and goes back to. */
    home: HTMLElement | undefined;
    readonly now = $derived.by(() => (now && puts(page ? from : at?.id) === this.puts ? now : undefined));
    constructor(puts: boolean) {
      this.puts = puts;
      $effect.pre(() => { if (this.now) this.shown = this.now; });
      $effect(() => { if (this.now && shown) this.made = true; });
      $effect(() => { this.here = this.made && this.ready && shown && !!this.now; });
      $effect(() => { void this.now; void this.here; void this.high; void from; void aside.past; untrack(this.place); });
    }
    /** After it has said how big nothing is. */
    begin = () => { queueMicrotask(() => { this.ready = this.made; }); };
    gone = () => { if (this.ready && !this.here) { this.made = this.ready = false; this.x = this.y = undefined; } };
    /** Round what it is about while it only says that. A page stands beside the strip, next to it as near as the screen has room for, under a player. */
    place = () => {
      const { now } = this;
      if (now) this.home = (page ? nodes.get(from ?? '') : at?.node) ?? this.home;
      if (!this.home?.isConnected || !root) return;
      const { top, height } = this.home.getBoundingClientRect(), all = root.getBoundingClientRect(), middle = top + height / 2 - all.top, edge = px(root, '--space-edge'), first = Math.max(edge, aside.past && aside.past + px(root, '--space-gap'));
      if (now) { this.x = page ? root.offsetWidth : edge - px(root, '--space-nest'); if (!page) this.tall = height; }
      this.y = this.here && page ? Math.max(first + this.high / 2, Math.min(all.height - edge - this.high / 2, middle)) : middle;
    };
    measure: Attachment<HTMLElement> = (node) => resized(() => { this.high = node.closest<HTMLElement>('.coastal-surface')!.offsetHeight - node.closest<HTMLElement>('.swap')!.offsetHeight + node.offsetHeight; }, node);
    /** Hears where its page has more to scroll to. */
    look: Attachment<HTMLElement> = (node) => {
      const read = () => {
        const more = (node.firstElementChild as HTMLElement).offsetHeight - node.clientHeight;
        this.head = px(node, '--size-control') + 2 * px(node, '--space-nest');
        this.long = more > 1; this.up = node.scrollTop > 1; this.down = more - node.scrollTop > 1;
      };
      const still = resized(read, node, node.firstElementChild!);
      node.addEventListener('scroll', read, { passive: true });
      return () => { still(); node.removeEventListener('scroll', read); this.long = this.up = this.down = false; };
    };
  }
  const under = new Says(false), over = new Says(true);
  const place = () => { under.place(); over.place(); };

  /** How far the pill reaches down and what stays put up, with the gap to what scrolls. Between the two it is in sight, and past them under the blur. At the foot the blur begins one of them earlier, so there is enough of it where the first icon stands on it. */
  let unit = $state(0), rest = $state(0), foots = $state(0), size = $state(0);
  const top = $derived((Math.max(aside.past, aside.pill) || rest) + unit), bottom = $derived(foots + unit + (foot.length || last ? size : 0));
  const fits: Attachment<HTMLElement> = (node) => resized(() => {
    unit = px(node, '--space-gap'); size = px(node, '--size-control'); rest = px(node, '--space-edge') + size;
    foots = few ? node.offsetHeight - few.offsetTop : px(node, '--space-edge');
  }, ...[node, few].filter((one) => one !== undefined));

  // Whoever pressed it with the keyboard goes on in it, and back to where they were when it goes.
  $effect(() => {
    if (!page) return;
    const node = untrack(() => nodes.get(from ?? ''))?.querySelector('button'), box = () => (puts(from) ? over : under).box;
    return () => { const had = [under, over].some(({ box }) => box?.contains(document.activeElement)); if (had && !page) node?.focus({ preventScroll: true }); else handKeys(() => (page ? box() : node ?? undefined)); };
  });
  // The glass may still have to be made for it.
  $effect(() => { const box = page && (puts(from) ? over : under).box; if (box && untrack(() => nodes.get(from ?? ''))?.querySelector(':focus-visible')) void tick().then(() => box.focus({ preventScroll: true })); });
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && page && shown && !event.defaultPrevented) { event.preventDefault(); if (back) back(); else onclose?.(); } };
  /** It was brought into sight from under the blur, so another one lies under the pointer. That one is only pointed at once the pointer moves. */
  let led = false;
  const go = (id: string, node: HTMLElement) => {
    at = { id, node }; place();
    if (puts(id) || !root) return;
    const box = node.getBoundingClientRect(), all = root.getBoundingClientRect();
    if (box.top - all.top < top || all.bottom - box.bottom < bottom) { led = true; node.scrollIntoView({ block: 'nearest' }); }
  };
  const watch = (id: string): Attachment<HTMLElement> => (node) => {
    nodes.set(id, node);
    const stop = new AbortController(), { signal } = stop;
    const leave = () => { if (at?.node === node) at = undefined; };
    // To the next one it goes straight on, without a moment of nothing in between.
    const past = pointed(node, (is) => { if (led) return; if (is) go(id, node); else setTimeout(leave); });
    node.addEventListener('pointermove', () => { if (led) { led = false; go(id, node); } }, { signal });
    node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) go(id, node); }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) leave(); }), { signal });
    return () => { if (nodes.get(id) === node) nodes.delete(id); stop.abort(); past(); untrack(leave); };
  };
  const quit = () => { if (led) { led = false; at = undefined; } };
</script>

{#snippet one(note: NoteContent)}
  {@const face = note.faces?.[0]}{@const id = note.id}{@const over = outs.find((one) => one.id === id)}
  <div class="one" {@attach watch(id)}>
    <Surface material="none" shape="circle" label={over?.out ? `Close ${note.title}` : called(note)} tells={{ open: !!page && from === note.id }} onclick={note.open}>
      {#if face || note.art}<span class:away={over}><Avatar name={face?.name ?? note.title} art={face ? face.art : note.art} status={face?.status} /></span>{#if over}<span class="close"><Swap fit={false} what={over.out ? 'close' : undefined}>{#snippet children()}<Surface material="glass" shape="circle"><Icon name="close" /></Surface>{/snippet}</Swap></span>{/if}{:else if note.icon}<span class="icon"><Icon name={note.icon} tone={note.tone} />{#if note.news}<span class="news"><Dot full /></span>{/if}</span>{/if}
      {#if note.done !== undefined}<Ring done={note.done} />{/if}
    </Surface>
  </div>
{/snippet}

{#snippet says(it: Says)}
  {#if it.made && it.shown}<div class="says" data-lg-live bind:this={it.box} role={page ? 'dialog' : undefined} tabindex="-1" aria-label={it.now?.page?.title} aria-hidden={!it.now?.page} inert={!it.here || !page} {@attach it.begin} {@attach follow('--x', () => it.x, 'push')} {@attach follow('--y', () => it.y, 'push')} {@attach share('--out', () => it.here, 'push', { gone: it.gone })}>
    <Surface material="glass" size="panel" shape="pill" nest fit><div class="sheet" data-ends="all" data-moves={it.moves || undefined} {@attach share('--grown', () => it.here && !!it.now?.page, 'push', { hear: (share) => { it.moves = share > 0 && share < 1; } })}><Swap id={it.here ? it.shown.id : 'nothing'} what={it.here ? it.shown : { id: 'nothing' }} fit stands={it.shown.page ? undefined : 'beside'}>{#snippet children({ note, page, deep }, here)}
      {#if note}<div class="words" {@attach follow('--tall', () => it.tall, 'push')}><Note short turned {note} /></div>
      {:else if page}<div class="page" {@attach here && it.measure} {@attach lands}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
        <div class="ends" {@attach !!runs && deepen(() => it.up, (now) => (it.above = now))} {@attach !!runs && deepen(() => it.down, (now) => (it.below = now))}><Fade edge="top" late flows stands={it.head} much={it.above}><Fade edge="bottom" late flows stands={it.head} much={it.below}><div class="body" class:long={it.long} class:deep role="group" aria-label={page.title} tabindex="0" {@attach here && it.look}><div>{@render page.content(here, page)}</div></div></Fade></Fade></div>
        {#if it.long && here && !runs}<div class="end" data-corner><Edge at="top" by="focus" within stands={it.head} shown={it.up} /></div>{/if}
        {#if deep}<Plane><div class="title" data-ends>{#if back}<Button bare size="small" material="none" icon="left" label="Back" onclick={back} />{/if}{#if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div></Plane>{/if}
      </div>{/if}
    {/snippet}</Swap></div>
    {#if it.long && !runs}<div class="end foot" data-corner data-body><Edge at="bottom" by="focus" within stands={it.head} shown={it.down} /></div>{/if}</Surface>
  </div>{/if}
{/snippet}

<svelte:window onkeydown={key} onresize={place} />
<!-- Takes every press beside it, so that only sends the page away and presses nothing. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if page && shown}<div class="outside" onclick={onclose}></div>{/if}
<div class="rail" role="group" aria-label={label} inert={!shown} bind:this={root} {@attach fits} {@attach focus(() => shown, 'push')} {@attach follow('--held', () => aside.past, 'carry')} {@attach follow('--top', () => top, 'carry')} {@attach follow('--bottom', () => bottom, 'carry')}>
  {@render says(under)}
  <Plane past><Fade edge="top" late past stands={top} much={runs}><Fade edge="bottom" late past stands={bottom} much={runs}><div class="many" onscroll={place} onpointerleave={quit} role="presentation"><Lazy {label} items={notes} key={({ id }) => id}>{#snippet children(note)}{@render one(note)}{/snippet}</Lazy></div></Fade></Fade></Plane>
  <!-- As everywhere in a side, what scrolls goes on under what stays put. -->
  {#if !runs}<div data-lg-live><Edge at="top" within falloff="left" stands={top} /><Edge at="bottom" within falloff="left" stands={bottom} /></div>{/if}
  {@render says(over)}
  <Plane><div class="few" bind:this={few}>
    {#each foot as note (note.id)}{@render one(note)}{/each}
    {#if last}{@const id = last.id}<div class="one" {@attach watch(id)}><Surface material="glass" shape="pill" size="panel" nest label={called(last)} tells={{ open: !!page && from === last.id }} onclick={last.open}><Swap id={String(!!last.news)} what={last}>{#snippet children(note)}<div class="own">{#if note.icon}<Icon name={note.icon} tone={note.tone} />{/if}{#if note.news}<Badge count={note.news} />{/if}</div>{/snippet}</Swap></Surface></div>{/if}
  </div></Plane>
  {#each outs as one (one)}<Goes face={one.face} out={one.out} from={one.from} to={one.to} onback={one.back} />{/each}
</div>

<style>
  .outside { position: absolute; inset: 0; pointer-events: auto; }
  .rail { --held: 0px; --top: 0px; --bottom: 0px; position: absolute; inset: 0 0 0 auto; width: var(--reach-blur); opacity: 0; visibility: hidden; }
  /* From under the pill, or the player it stands in, to what stays put. The sheet goes on past the screen and so does this, for the blur to see. As wide as leaves room for the ring of the keyboard. */
  .many { position: absolute; inset: 0 calc(var(--space-section) + var(--space-edge) - var(--space-nest)) 0 auto; width: calc(var(--size-control) + 2 * var(--space-nest)); padding-inline: var(--space-nest); padding-block: calc(var(--space-section) + var(--top)) calc(var(--space-section) + var(--bottom)); scroll-padding-block: calc(var(--space-section) + var(--top)) calc(var(--space-section) + var(--bottom)); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: auto; }
  .few { position: absolute; inset: auto var(--space-edge) max(var(--space-edge), env(safe-area-inset-bottom)) auto; width: var(--size-control); display: grid; gap: var(--space-gap); }
  .own { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-nest); min-height: calc(var(--size-control) - 2 * var(--space-nest)); }
  /* Up to halfway to the next, so there is always one that is pointed at. */
  .one { position: relative; pointer-events: auto; }
  .one::before { content: ''; position: absolute; inset: calc(var(--space-gap) / -2) 0; }
  .away { opacity: 0; }
  .close { position: absolute; inset: 0; }
  .icon { position: relative; display: block; }
  .news { position: absolute; display: flex; top: calc(var(--space-nest) / -2); right: calc(var(--space-nest) / -2); }
  /* Under the strip, so what it is about stands on it. From the middle of that to where it belongs, with its size on the same spring. */
  .says { --x: 0px; --y: 0px; --out: 0; position: absolute; top: var(--y); right: calc((1 - var(--out)) * (var(--space-edge) + var(--size-control) / 2 - var(--space-nest)) + var(--out) * var(--x)); display: grid; align-content: center; width: max-content; height: 0; pointer-events: none; outline: none; }
  /* As wide as a panel. What is more than fits on the screen scrolls. */
  .page { position: relative; display: flex; flex-direction: column; width: calc(min(var(--size-panel), 100vw - var(--reach-blur) - var(--space-edge)) - 2 * var(--space-nest)); max-height: calc(100svh - max(var(--space-edge), var(--held) + var(--space-gap)) - var(--space-edge) - 2 * var(--space-nest)); }
  .title { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  h2 { margin: 0; font: inherit; pointer-events: auto; }
  /* It goes on to the edge of the glass on every side, under the title too, and ends nowhere before that. */
  .ends { display: grid; grid-template-rows: minmax(0, 1fr); min-height: 0; margin: calc(-1 * var(--space-nest)); }
  .body { min-height: 0; }
  .body > div { padding: var(--space-nest); }
  .deep > div { padding-block-start: calc(var(--size-control) + 2 * var(--space-nest)); }
  .long { overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; }
  /* The canvas of a glass in it can reach further down than the glass, and there is nothing to scroll to there. */
  .long > div { overflow: visible clip; }
  /* Halfway there is more of the page than of the glass. Then it runs out towards the ends it grows to, and is cut off nowhere. */
  .sheet { --grown: 0; --out-over: calc(4 * var(--grown) * (1 - var(--grown)) * var(--size-control)); margin: calc(-1 * var(--space-nest)); padding: var(--space-nest); }
  [data-moves] { mask: linear-gradient(to left, transparent, var(--canvas) var(--out-over)), linear-gradient(to top, transparent, var(--canvas) var(--out-over)); mask-composite: intersect; }
  .end { position: absolute; inset: calc(-1 * var(--space-nest)); overflow: clip; --side: var(--size-panel); pointer-events: none; }
  .foot { inset: 0; }
  .words { --tall: 0px; display: grid; align-items: center; width: max-content; max-width: calc(var(--size-panel) - 2 * var(--space-nest)); min-height: var(--tall); }
</style>
