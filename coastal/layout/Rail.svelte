<!--
  A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it.
  No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass that grows out from behind it to the left, and goes along from one to the next. The picture itself never moves: it is the right end of it.
  Pressed, that same glass grows on into the page of it, beside the strip. It goes back behind what it came from.
  Someone's picture goes over into their page. What closes the page splits off its glass there, and flows back into it. The page of a pill splits out of that pill, which closes it meanwhile. What there is to say about it splits out of it the same way, and flows back in when that has been said.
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
  import { called, reads, saying, type Face, type NoteContent } from '../elements/note';
  import { useSaying } from '../elements/saying.svelte';
  import Group from '../materials/Group.svelte';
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
  import Scene from './Scene.svelte';
  import type { SidePage } from './Side.svelte';
  let { label, there = true, open = false, notes, foot = [], last, news = [], onleave, page, from, back, onclose }: {
    /** For a screen reader. */
    label: string;
    /** It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. */
    there?: boolean;
    /** The side it belongs to is open and has its place. */
    open?: boolean;
    /** The ones it is about, like friends, in the order they stand. As many as there are: they scroll, and only those in sight exist. Their `actions` stand at the far end of what they say, for something like a pin. */
    notes: NoteContent[];
    /** The few that stay put at the foot. */
    foot?: NoteContent[];
    /** Stands in a pill of its own under all of that, like the `Pill` on top: its icon, and how much is new. */
    last?: NoteContent;
    /** Everything there is to say about `last`, the newest first. It comes out of that pill beside the strip, one at a time, and says how many more wait. While a page is open it waits. */
    news?: NoteContent[];
    /** This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `news`. */
    onleave?: (note: NoteContent, sent: boolean) => void;
    /** What was pressed, to use right there beside the strip, while everything else stays as it is. The `open` of a note brings it. Another one takes its place in the same glass. */
    page?: SidePage;
    /** The `id` of the one on the strip that the page is of. It stands next to that, or without one next to the `Pill` on top. */
    from?: string;
    /** The way back, for a page that came out of another. Only such a page has its title over it: what the first one is about stands right beside it. */
    back?: () => void;
    /** Someone wants the page gone: a press beside it, or Escape. */
    onclose?: () => void;
  } = $props();
  const { deepen, focus, follow, pull, share } = useMotion(), aside = useAside();
  const runs = $derived(Number(!runsOutBlurred()));
  const shown = $derived(there && !open);
  $effect(() => { aside.page = shown && !!page; return () => { aside.page = false; }; });
  $effect(() => { aside.rail = there; return () => { aside.rail = false; }; });

  /** What someone points at, or is on with the keyboard, and where that is. */
  let at = $state.raw<{ id: string; node: HTMLElement }>(), root = $state<HTMLElement>(), few = $state<HTMLElement>();
  /** Nobody changes places under whoever is pointing at one or has a page open: how they are changes at once, where they stand waits until all of that has gone back. */
  let stood: string[] = [];
  const stand = $derived.by(() => {
    if (!page && !at && !all[0].seen && !outs.length) { stood = notes.map(({ id }) => id); return notes; }
    const place = new Map(stood.map((id, i) => [id, i]));
    return notes.toSorted((one, other) => (place.get(one.id) ?? stood.length) - (place.get(other.id) ?? stood.length));
  });
  const said = $derived([...notes, ...foot].find(({ id }) => id === at?.id));
  // The strip shows the face or the icon already. What it says is only the words, and what one can do right there.
  const words = (note: NoteContent): NoteContent => ({ ...note, sign: undefined, open: undefined });
  /** What the pill at the foot says by itself, by the same rules as the one on top. */
  const tells = useSaying(() => (last ? news : []), () => shown && !page, (note, sent) => onleave?.(note, sent));
  const told = $derived<Now | undefined>(tells.front && { id: saying(tells.front), note: tells.front, tells: true });
  type Now = { id: string; note?: NoteContent; /** It comes out of the pill by itself, whole, so it stands beside the strip like a page. */ tells?: boolean; page?: SidePage; /** It came out of another, so it says what it is. */ deep?: boolean };
  /** The page goes before what is pointed at, so nothing changes under whoever is using it. */
  const now = $derived<Now | undefined>(page ? { id: `page ${page.id}`, page, deep: !!back } : said && { id: reads(words(said)), note: words(said) });
  /** Of the three pieces of glass, the one that is about this: what scrolls, what stays put, or the pill. */
  const which = (id?: string) => (id === undefined ? 0 : last?.id === id ? 2 : Number(foot.some((note) => note.id === id)));
  const closes = $derived(shown && !!page && !!last && from === last.id);
  /** Where each of them stands, for as long as it exists. */
  const nodes = new Map<string, HTMLElement>();
  /** Where the `Pill` on top stands. */
  let above = $state<HTMLElement>();
  const homeOf = (id?: string) => (id === undefined ? above : nodes.get(id));
  const px = (node: Element, name: string) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;

  /** What has its page open, or its way there or back. Its place on the strip is what closes that, and a picture is over in the page. */
  class Out {
    readonly id: string;
    readonly out = $derived.by(() => shown && !!page && from === this.id);
    /** What closes it exists, still one with the glass, so it can split off. */
    made = $state(false);
    /** That is back in the glass, and the picture back on the strip. */
    joined = $state(false); home = $state(true);
    /** Whose picture went over. */
    face = $state.raw<Face>();
    /** Where its place is, and whether that is in sight. */
    at = $state(0); seen = $state(false);
    readonly title: string;
    page: HTMLElement;
    constructor(id: string, title: string, page: HTMLElement) { this.id = id; this.title = title; this.page = page; }
    from = () => nodes.get(this.id)?.querySelector<HTMLElement>('.avatar');
    /** The one that counts, when what it stands in is just changing. */
    to = () => { const all = [...this.page.querySelectorAll<HTMLElement>('.avatar')].filter((one) => one.dataset.who === this.face?.name); return all.find((one) => !one.closest('.slot[inert]')) ?? all[0]; };
    begin = () => { queueMicrotask(() => { this.made = true; if (!this.out) this.joined = true; }); };
    stands: Attachment<HTMLElement> = (node) => { node.style.setProperty('--at', `${this.at}px`); };
  }
  let outs = $state.raw<Out[]>([]);
  $effect(() => { if (outs.length) untrack(place); });
  $effect(() => { const left = outs.filter(({ out, joined, home }) => out || !joined || !home); if (left.length < outs.length) outs = left; });
  /** Its page is there. If someone's picture is in it, that is the one from the strip. */
  const lands: Attachment<HTMLElement> = (node) => {
    const id = untrack(() => from), note = untrack(() => [...notes, ...foot].find((note) => note.id === id));
    if (note) void tick().then(() => {
      if (!node.isConnected || !page) return;
      const had = outs.find((one) => one.id === note.id), one = had ?? new Out(note.id, note.title, node), before = one.page;
      one.page = node; one.joined = false; one.face ??= note.faces?.[0];
      if (!one.to()) { if (had?.face) one.page = before; if (!had) one.face = undefined; }
      one.home = !one.face;
      if (!had) outs = [...outs, one];
    });
  };

  /**
   * The one piece of glass. It only exists while it can be seen: made as small as nothing behind what it is about, and from there it grows.
   * There is one for what scrolls, which stands under the blur at both ends, and one for what stays put over it, so it is always right behind what it is about.
   * The third is of the pill. That is glass already, so its page splits out of it, and pointed at it says nothing more.
   */
  class Says {
    readonly kind: 0 | 1 | 2;
    made = $state(false); ready = $state(false); here = $state(false);
    shown = $state.raw<Now>();
    /** The picture behind its page, also while that leaves. */
    art = $state<string>();
    x = $state<number>(); y = $state<number>();
    /** How high its page is, and how high what it is about. */
    high = $state(0); tall = $state(0);
    /** On its way between the two, so there is less of the glass than of the page. */
    moves = $state(false);
    /** There is enough of it to see. */
    seen = $state(false);
    /** There is more of its page than fits, and which way. */
    long = $state(false); up = $state(false); down = $state(false); head = $state(0);
    /** How much of its page runs out there, on the way from none to all of it. */
    above = $state(0); below = $state(0);
    box = $state<HTMLElement>();
    /** The one it came out from behind, and goes back to. */
    home: HTMLElement | undefined;
    readonly now = $derived.by(() => (this.kind === 2 && !page ? told : now && which(page ? from : at?.id) === this.kind ? now : undefined));
    constructor(kind: 0 | 1 | 2) {
      this.kind = kind;
      $effect.pre(() => { if (this.now) this.shown = this.now; if (this.now?.page?.art) this.art = this.now.page.art; });
      $effect(() => { if (this.now && shown) this.made = true; });
      $effect(() => { this.here = this.made && this.ready && shown && !!this.now; });
      $effect(() => { void this.now; void this.here; void this.high; void from; void aside.past; untrack(this.place); });
    }
    /** After it has said how big nothing is. */
    begin = () => { queueMicrotask(() => { this.ready = this.made; }); };
    gone = () => { if (this.ready && !this.here) { this.made = this.ready = false; this.x = this.y = undefined; this.high = 0; for (const one of outs) if (!one.out && which(one.id) === this.kind) one.joined = true; } };
    /** Round what it is about while it only says that. A page stands beside the strip, next to it as near as the screen has room for, under a player. */
    place = () => {
      const { now } = this, beside = !!page || !!now?.tells;
      if (now) this.home = (now.tells ? homeOf(last?.id) : page ? homeOf(from) : at?.node) ?? this.home;
      if (!this.home?.isConnected || !root || (this.kind === 2 && !this.high)) return;
      const { top, height } = this.home.getBoundingClientRect(), all = root.getBoundingClientRect(), middle = top + height / 2 - all.top, edge = px(root, '--space-edge'), first = Math.max(edge, aside.past && aside.past + px(root, '--space-gap'));
      if (now) { this.x = beside ? root.offsetWidth : edge - px(root, '--space-nest'); if (!beside) this.tall = height; }
      this.y = this.here && beside ? Math.max(first + this.high / 2, Math.min(all.height - edge - this.high / 2, middle)) : middle;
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
  const all = [new Says(0), new Says(1), new Says(2)] as const;
  /** Where the pill ends. */
  let ends = $state(0);
  const place = () => {
    for (const one of all) one.place();
    const room = root?.getBoundingClientRect();
    if (!room) return;
    const list = root?.querySelector('.many');
    if (list) more = Math.max(0, list.scrollHeight - list.clientHeight - list.scrollTop);
    if (few) ends = few.getBoundingClientRect().bottom - room.top;
    for (const one of outs) {
      const box = nodes.get(one.id)?.getBoundingClientRect(), at = box && box.top + box.height / 2 - room.top;
      if (at !== undefined) one.at = at;
      one.seen = at !== undefined && (!!which(one.id) || (at > top - size / 2 && at < room.height - bottom + size / 2));
    }
  };
  /** How far the pill reaches down and what stays put up, with the gap to what scrolls. Between the two it is in sight, and past them under the blur. At the foot it goes under one of them earlier, so there is enough of it where the first icon stands on it, but only as far as there is more to come: the last one ends up clear of it. */
  let unit = $state(0), rest = $state(0), foots = $state(0), size = $state(0), more = $state(0);
  const top = $derived((Math.max(aside.past, aside.pill) || rest) + unit), bottom = $derived(foots + unit), under = $derived(bottom + (foot.length || last ? Math.min(size, more) : 0));
  const fits: Attachment<HTMLElement> = (node) => resized(() => {
    unit = px(node, '--space-gap'); size = px(node, '--size-control'); rest = px(node, '--space-edge') + size;
    foots = few ? node.offsetHeight - few.offsetTop : px(node, '--space-edge');
    place();
  }, ...[node, few].filter((one) => one !== undefined));

  // Whoever pressed it with the keyboard goes on in it, and back to where they were when it goes.
  $effect(() => {
    if (!page) return;
    const node = untrack(() => (from === undefined ? document.activeElement as HTMLElement | null : nodes.get(from)?.querySelector('button'))), box = () => all[which(from)].box;
    return () => { const had = all.some(({ box }) => box?.contains(document.activeElement)); if (had && !page) node?.focus({ preventScroll: true }); else handKeys(() => (page ? box() : node ?? undefined)); };
  });
  // The glass may still have to be made for it.
  $effect(() => { const box = page && all[which(from)].box; if (box && untrack(() => (from === undefined ? document : nodes.get(from)))?.querySelector(':focus-visible')) void tick().then(() => box.focus({ preventScroll: true })); });
  const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && page && shown && !event.defaultPrevented) { event.preventDefault(); if (back) back(); else onclose?.(); } };
  /** Whether one that scrolls stands between the pill and what stays put. Past that it lies under those, and a pointer there means them. */
  const clear = (node: HTMLElement) => { const box = node.getBoundingClientRect(), room = root!.getBoundingClientRect(), middle = box.top + box.height / 2 - room.top; return middle > top && middle < room.height - bottom; };
  /** It was brought into sight from under the blur, so another one lies under the pointer. That one is only pointed at once the pointer moves. */
  let led = false;
  /** Only the keyboard brings one into sight: under a pointer nothing moves. */
  const go = (id: string, node: HTMLElement, keys = false) => {
    if (!root || (!keys && !which(id) && !clear(node))) return;
    at = { id, node }; place();
    if (which(id) || !keys) return;
    const box = node.getBoundingClientRect(), all = root.getBoundingClientRect();
    if (box.top - all.top < top || all.bottom - box.bottom < bottom) { led = true; node.scrollIntoView({ block: 'nearest' }); }
  };
  /** Whoever goes on to what it says is still pointing at it, for what can be done there. */
  let on = false;
  const holds: Attachment<HTMLElement> = (node) => {
    const stop = pointed(node, (is) => { on = is; const now = at; if (!is) setTimeout(() => { if (!on && at === now) at = undefined; }); });
    return () => { stop(); on = false; };
  };
  const watch = (id: string): Attachment<HTMLElement> => (node) => {
    nodes.set(id, node);
    const stop = new AbortController(), { signal } = stop;
    const leave = () => { if (at?.node === node && !on) at = undefined; };
    // To the next one it goes straight on, without a moment of nothing in between.
    const past = pointed(node, (is) => { if (led) return; if (is) go(id, node); else setTimeout(leave); });
    node.addEventListener('pointermove', () => { if (led) { led = false; go(id, node); } }, { signal });
    node.addEventListener('focusin', (event) => { if ((event.target as Element).matches(':focus-visible')) go(id, node, true); }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', () => queueMicrotask(() => { if (!signal.aborted) leave(); }), { signal });
    return () => { if (nodes.get(id) === node) nodes.delete(id); stop.abort(); past(); untrack(leave); };
  };
  const quit = () => { if (led) { led = false; at = undefined; } };
</script>

{#snippet one(note: NoteContent)}
  {@const face = note.faces?.[0]}{@const id = note.id}{@const over = outs.find((one) => one.id === id)}
  <div class="one" inert={over?.out} {@attach watch(id)}>
    {#if face || note.art}<span class:away={over}><Avatar name={face?.name ?? note.title} art={face ? face.art : note.art} status={face?.status} pinned={face?.pinned} label={called(note)} open={!!page && from === note.id} onclick={note.open} /></span>
    {:else}<Surface material="none" shape="circle" label={called(note)} tells={{ open: !!page && from === note.id }} onclick={note.open}>{#if note.icon}<Swap fit={false} id={note.icon} what={over?.out ? undefined : note}>{#snippet children(note)}<span class="sign"><span class="icon"><Icon name={note.icon!} tone={note.tone} />{#if note.news}<span class="news"><Dot full /></span>{/if}</span></span>{/snippet}</Swap>{/if}</Surface>{/if}
    {#if note.done !== undefined}<Ring done={note.done} />{/if}
  </div>
{/snippet}

{#snippet says(it: Says)}
  {@const own = it.kind === 2 ? last : undefined}
  {#if own || it.made}<div class="says" data-lg-live {@attach follow('--x', () => it.x, 'push')} {@attach follow('--y', () => it.y, 'push')} {@attach share('--out', () => !!own || it.here, 'push', { gone: it.gone, hear: (share) => { it.seen = share > 0.02; } })}><Group>
    {#if it.made && it.shown}<div class="box" bind:this={it.box} role={page ? 'dialog' : undefined} tabindex="-1" aria-label={it.now?.page?.title} aria-hidden={!it.now?.page && !it.now?.tells && !it.shown.note?.actions} inert={!it.here} {@attach it.begin} {@attach holds} {@attach it.kind === 2 && tells.hold}>
    <Surface material="glass" size="panel" shape="pill" nest fit connected={own && !it.here} onjoin={it.gone}>{#if it.art}<div class="end foot" data-corner data-body><Scene within art={it.art} out={it.here && !!it.now?.page?.art} onback={() => { if (!it.now?.page?.art) it.art = undefined; }} /></div>{/if}<div class="sheet" data-ends="all" data-moves={it.moves || undefined} {@attach share('--grown', () => !!own || (it.here && !!it.now?.page), 'push', { hear: (share) => { it.moves = share > 0 && share < 1; } })}><Swap id={own || it.here ? it.shown.id : 'nothing'} what={own || it.here ? it.shown : { id: 'nothing' }} fit stands={it.shown.page || it.shown.tells ? undefined : 'beside'}>{#snippet children({ note, page, deep, tells: whole }, here)}
      {#if note && whole}<div class="told" role="status" {@attach here && it.measure} {@attach pull(() => here && !!told, tells.leave, 'up')}><Note note={tells.timed(note)} more={here ? tells.others.length : 0} /></div>
      {:else if note}<div class="words" {@attach follow('--tall', () => it.tall, 'push')}><Note short turned {note} /></div>
      {:else if page}<div class="page" {@attach here && it.measure} {@attach lands}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls, so the keyboard has to reach it) -->
        <div class="ends" {@attach !!runs && deepen(() => it.up, (now) => (it.above = now))} {@attach !!runs && deepen(() => it.down, (now) => (it.below = now))}><Fade edge="top" late flows stands={it.head} much={it.above}><Fade edge="bottom" late flows stands={it.head} much={it.below}><div class="body" class:long={it.long} {@attach follow('--deep', () => Number(!!deep && !page.named), 'push', '')} role="group" aria-label={page.title} tabindex="0" {@attach here && it.look}><div>{@render page.content(here, page)}</div></div></Fade></Fade></div>
        {#if it.long && here && !runs}<div class="end" data-corner><Edge at="top" by="focus" within stands={it.head} shown={it.up} /></div>{/if}
        <Plane><Swap id={deep ? page.id : undefined} what={deep ? page : undefined}>{#snippet children(page)}<div class="title" data-ends>{#if back}<Button bare size="small" material="none" icon="left" label="Back" onclick={back} />{/if}{#if page.named}<!-- What is in it says so. -->{:else if page.href}<h2><Link role="title" label={page.title} href={page.href} /></h2>{:else}<Text as="h2" role="title">{page.title}</Text>{/if}</div>{/snippet}</Swap></Plane>
      </div>{/if}
    {/snippet}</Swap></div>
    {#if it.long && !runs}<div class="end foot" data-corner data-body><Edge at="bottom" by="focus" within stands={it.head} shown={it.down} /></div>{/if}</Surface>
    </div>{:else if own}<div class="kept"></div>{/if}
    {#each outs.filter(({ id }) => which(id) === it.kind) as one (one)}<div class="close" {@attach one.begin} {@attach one.stands}><Button bare icon="close" label="Close {one.title}" connected={!(one.made && one.out && one.seen)} onjoin={() => { if (!one.out) one.joined = true; }} onclick={onclose} /></div>{/each}
    {#if own}<div class="own" {@attach (node) => { node.style.setProperty('--at', `${ends}px`); }}><div class="one" {@attach watch(own.id)}><Surface material="glass" shape="pill" size="panel" nest label={closes ? `Close ${own.title}` : called(own)} tells={{ open: closes }} onclick={closes ? onclose : own.open}><Swap id={closes ? 'close' : String(!!own.news)} what={closes ? { ...own, icon: 'close' as const, news: undefined } : own}>{#snippet children(note)}<div class="stack" data-body>{#if note.news}<Badge count={note.news} />{/if}{#if note.icon}<Icon name={note.icon} tone={note.tone} />{/if}</div>{/snippet}</Swap></Surface></div></div>{/if}
  </Group>  </div>{/if}
{/snippet}

<svelte:window onkeydown={key} onresize={place} />
<!-- Takes every press beside it, so that only sends the page away and presses nothing. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
{#if page && shown}<div class="outside" onclick={onclose}></div>{/if}
<div class="rail" role="group" aria-label={label} inert={!shown} bind:this={root} {@attach fits} {@attach focus(() => shown, 'push')} {@attach follow('--held', () => aside.past, 'carry')} {@attach follow('--top', () => top, 'carry')} {@attach follow('--bottom', () => bottom, 'carry')}>
  <div class="above" bind:this={above} {@attach (node) => { node.style.setProperty('--pill', `${aside.pill}px`); }}></div>
  {@render says(all[0])}
  <Plane past><Fade edge="top" late past stands={top} much={runs}><Fade edge="bottom" late past stands={under} much={runs}><div class="many" {@attach (node) => resized(place, node, node.firstElementChild!)} onscroll={place} onpointerleave={quit} role="presentation"><Lazy {label} items={stand} key={({ id }) => id} grows onmove={place}>{#snippet children(note)}{@render one(note)}{/snippet}</Lazy></div></Fade></Fade></Plane>
  <!-- As everywhere in a side, what scrolls goes on under what stays put. -->
  {#if !runs}<div data-lg-live><Edge at="top" within falloff="left" stands={top} /><Edge at="bottom" within falloff="left" stands={under} /></div>{/if}
  {@render says(all[1])}
  <Plane><div class="few" bind:this={few}>
    {#each foot as note (note.id)}{@render one(note)}{/each}
    {#if last}<div class="kept" {@attach follow('--news', () => Number(!!last.news), 'push', '')}></div>{/if}
  </div></Plane>
  {@render says(all[2])}
  {#each outs as one (one)}{#if one.face}<Goes face={one.face} out={one.out} from={one.from} to={one.to} onback={() => { one.home = true; }} />{/if}{/each}
</div>

<style>
  .outside { position: absolute; inset: 0; pointer-events: auto; }
  .rail { --held: 0px; --top: 0px; --bottom: 0px; position: absolute; inset: 0 0 0 auto; width: var(--reach-blur); opacity: 0; visibility: hidden; }
  /* From under the pill, or the player it stands in, to what stays put. The sheet goes on past the screen and so does this, for the blur to see. As wide as leaves room for the ring of the keyboard. */
  .many { position: absolute; inset: 0 calc(var(--space-section) + var(--space-edge) - var(--space-nest)) 0 auto; width: calc(var(--size-control) + 2 * var(--space-nest)); padding-inline: var(--space-nest); padding-block: calc(var(--space-section) + var(--top)) calc(var(--space-section) + var(--bottom)); scroll-padding-block: calc(var(--space-section) + var(--top)) calc(var(--space-section) + var(--bottom)); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; pointer-events: none; }
  .above { --pill: 0px; position: absolute; top: var(--space-edge); right: var(--space-edge); width: var(--size-control); height: max(var(--size-control), var(--pill) - var(--space-edge)); pointer-events: none; }
  .few { position: absolute; inset: auto var(--space-edge) max(var(--space-edge), env(safe-area-inset-bottom)) auto; width: var(--size-control); display: grid; gap: var(--space-gap); }
  /* As high as the pill is at rest: an icon, and the number over it. What it turns into while its page is open stands in this place too, so nothing else moves. */
  .kept { --news: 0; width: var(--size-control); height: calc(var(--size-control) + var(--news) * (var(--space-nest) + var(--size-icon))); }
  .stack { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-nest); min-height: calc(var(--size-control) - 2 * var(--space-nest)); }
  /* Up to halfway to the next, so there is always one that is pointed at. */
  .one { position: relative; pointer-events: auto; }
  .one::before { content: ''; position: absolute; inset: calc(var(--space-gap) / -2) 0; }
  .away { opacity: 0; }
  .sign { display: grid; place-items: center; width: var(--size-control); height: var(--size-control); }
  .icon { position: relative; display: block; }
  .news { position: absolute; display: flex; top: calc(var(--space-nest) / -2); right: calc(var(--space-nest) / -2); }
  /* Under the strip, so what it is about stands on it. From the middle of that to where it belongs, with its size on the same spring. */
  .says { --x: 0px; --y: 0px; --out: 0; --right: calc((1 - var(--out)) * (var(--space-edge) + var(--size-control) / 2 - var(--space-nest)) + var(--out) * var(--x)); position: absolute; top: var(--y); right: var(--right); display: grid; align-content: center; width: max-content; height: 0; pointer-events: none; }
  /* Where the picture was on the strip, wherever the glass is by now. */
  .close, .own { --at: 0px; position: absolute; top: calc(100% / 2 + var(--at) - var(--y) - var(--size-control) / 2); right: calc(var(--space-edge) - var(--right)); }
  /* Held at its foot, so it only ever grows up. */
  .own { top: calc(100% / 2 + var(--at) - var(--y)); display: grid; align-content: end; width: var(--size-control); height: 0; }
  .box { outline: none; }
  /* As wide as a panel. What is more than fits on the screen scrolls. */
  .page { position: relative; display: flex; flex-direction: column; width: calc(min(var(--size-panel), 100vw - var(--reach-blur) - var(--space-edge)) - 2 * var(--space-nest)); max-height: calc(100svh - max(var(--space-edge), var(--held) + var(--space-gap)) - var(--space-edge) - 2 * var(--space-nest)); }
  .title { display: flex; align-items: center; gap: var(--space-nest); min-height: var(--size-control); }
  h2 { margin: 0; font: inherit; pointer-events: auto; }
  /* It goes on to the edge of the glass on every side, under the title too, and ends nowhere before that. */
  .ends { display: grid; grid-template-rows: minmax(0, 1fr); min-height: 0; margin: calc(-1 * var(--space-nest)); }
  .body { min-height: 0; }
  .body > div { padding: var(--space-nest); }
  /* Cards as high as in a side. A section goes on to the edge of the glass, and no strip stands over it here. */
  .body { --deep: 0; --outer-card: var(--size-dial); }
  .body :global(section) { --clear: 0px; margin: var(--space-gap) calc(-1 * var(--space-nest)); }
  /* Room for the title over it, which comes and goes. */
  .body > div { padding-block-start: calc(var(--space-nest) + var(--deep) * (var(--size-control) + var(--space-nest))); }
  /* What a page has more of for a while brings the gap over it along, so none is left when it goes. */
  .body > div > :global(.swap > .slot) { box-sizing: border-box; padding-block-start: var(--space-gap); }
  .long { overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: none; }
  /* The canvas of a glass in it can reach further down than the glass, and there is nothing to scroll to there. */
  .long > div { overflow: visible clip; }
  /* Halfway there is more of the page than of the glass. Then it runs out towards the ends it grows to, and is cut off nowhere. by hand: nothing at both ends and all of it halfway */
  .sheet { --grown: 0; --out-over: calc(4 * var(--grown) * (1 - var(--grown)) * var(--size-control)); margin: calc(-1 * var(--space-nest)); padding: var(--space-nest); }
  [data-moves] { mask: linear-gradient(to left, transparent, var(--canvas) var(--out-over)), linear-gradient(to top, transparent, var(--canvas) var(--out-over)); mask-composite: intersect; }
  .end { position: absolute; inset: calc(-1 * var(--space-nest)); overflow: clip; --side: var(--size-panel); pointer-events: none; }
  .foot { inset: 0; }
  /* A finger on what it says holds that, and never the page. */
  .told { touch-action: none; width: max-content; max-width: calc(min(var(--size-panel), 100vw - var(--reach-blur) - var(--space-edge)) - 2 * var(--space-nest)); }
  .words { --tall: 0px; display: grid; align-items: center; width: max-content; max-width: calc(var(--size-panel) - 2 * var(--space-nest)); min-height: var(--tall); }
</style>
