<!--
  A chat over whatever is on the screen. At rest it is a small pill in a corner. Pressed, the same glass opens into a line to write in, and
  what you send splits off from it and goes up. What others say comes out of it too, open or not, and after a while it goes on up and out.
  One more button of glass stands in it, open or not: it turns the line into reactions, and with something written it sends that.
  What goes up goes out of focus at the top, and only that: what is behind it stays as it is. Open, it scrolls back to what was said before,
  and what goes down flows into the pill it came from.
-->
<script lang="ts">
  import { flushSync, tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Badge from '../elements/Badge.svelte';
  import Bubble from '../elements/Bubble.svelte';
  import Button from '../elements/Button.svelte';
  import { reactions as usual, type ChatLine, type Felt, type Reaction, type Who } from '../elements/chat';
  import Icon from '../elements/Icon.svelte';
  import Surface from '../elements/Surface.svelte';
  import Fade from '../materials/Fade.svelte';
  import Group from '../materials/Group.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Rise from '../materials/Rise.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  import { useAside } from './aside.svelte';

  let { lines, you, felt = [], open = $bindable(false), shown = true, at = 'right', aside = false, above = 0, keys = false, hint = 'Say something', reactions = usual, onsend, onreact, ongone }: {
    /** Everything said, the newest last. What someone is still writing stands after that, with `writing`. */
    lines: ChatLine[];
    /** You, for the picture beside what you say. */
    you?: Who;
    /** Reactions to what is on the screen, from everyone. A new one rises. */
    felt?: Felt[];
    /** There is a line to write in. */
    open?: boolean;
    /** Lets the pill step aside, like when a film hides its controls. What someone says still comes, without the pill. */
    shown?: boolean;
    /** The corner it lives in. A person may want the other one. */
    at?: 'right' | 'left';
    /** The side is open, or a page of it beside its strip. On the right it moves over for it, and where that leaves no room it waits. For the strip itself it does so by itself. */
    aside?: boolean;
    /** Leaves this much free under it, in px, like what the controls of a `FullPlayer` take. */
    above?: number;
    /** Enter opens it and C too, and R the reactions, from wherever the keyboard is. For over a film, where nothing else needs those. */
    keys?: boolean;
    /** Stands in the empty line. */
    hint?: string;
    /** What can be felt in one press. Six fit on a phone. */
    reactions?: Reaction[];
    onsend: (text: string) => void;
    /** Someone presses a reaction, to what is on the screen or to something said. */
    onreact: (sign: string, line?: ChatLine) => void;
    /** This one has risen out of sight. Take it out of `felt`. */
    ongone: (felt: Felt) => void;
  } = $props();
  /** How many are in sight at once, open and at rest, and how many seconds one stays at rest. Of several that came at once, each leaves so many ms after the one before. One `Group` draws eight pieces of glass at most: these, the pill and one on its way out. */
  const MOST = 6, FEW = 3, STAYS = 6, APART = 200;
  const { focus, follow, share } = useMotion(), link = useLink(), side = useAside();

  let picking = $state(false), draft = $state(''), about = $state<string>(), root = $state<HTMLElement>(), input = $state<HTMLTextAreaElement>(), home = $state<HTMLElement>(), over = $state(false);
  const text = $derived(draft.trim()), view = $derived(!open ? 'rest' : picking ? 'pick' : 'write'), sends = $derived(view === 'write' && !!text);

  /** What is still being written is not said yet, so it is neither old nor news. */
  const saidOf = (all: ChatLine[]) => new Set(all.filter(({ writing }) => !writing).map(({ id }) => id));
  // What has been said for long enough at rest, or was there from the start. Open, all of it counts as seen.
  let old = $state.raw(saidOf(untrack(() => lines))), lingers = $state.raw(new Set<string>()), unseen = $state(0);
  const since = new Map<string, number>(), known = saidOf(untrack(() => lines));
  /** From now on they are there for their whole time, and the oldest leaves first. */
  const stay = (ids: string[], from = performance.now()) => ids.forEach((id, i) => since.set(id, from + i * APART));
  const fresh = $derived(lines.filter(({ id }) => !old.has(id)));
  $effect.pre(() => {
    const news = lines.filter(({ id, writing }) => !writing && !known.has(id)), here = open;
    untrack(() => {
      for (const { id, from } of news) { known.add(id); stay([id], Math.max(performance.now(), Math.max(0, ...since.values()) + APART)); if (from && !here) unseen += 1; }
      if (here) { unseen = 0; if (fresh.length) old = saidOf(lines); }
    });
  });
  $effect(() => {
    if (open || over || about) return;
    const waits = fresh.filter(({ writing }) => !writing).map(({ id }) => setTimeout(() => { old = new Set([...old, id]); }, Math.max(0, STAYS * 1000 - (performance.now() - (since.get(id) ?? 0)))));
    // Let go by the pointer, they are there for their whole time again.
    return () => { waits.forEach(clearTimeout); if (over || about) stay(fresh.map(({ id }) => id)); };
  });

  /** How high a line and the space under it are, also of one that is not there now. */
  let highs = $state.raw<Record<string, number>>({});
  const measure = (id: string): Attachment<HTMLElement> => (node) => resized(() => {
    const high = node.offsetHeight, had = highOf(id);
    if (highs[id] === high) return;
    highs = { ...highs, [id]: high };
    // One that comes up from below was only a guess until now. What stands over it stays where it is.
    if (back && !stood.known.has(id) && rows.at(-1)?.line.id === id) back += high - had;
    stood.known.add(id);
  }, node);
  /** Until it has been there, it counts as one line of words. */
  const single = $derived(Math.min(...Object.values(highs)));
  const highOf = (id: string) => highs[id] ?? (Number.isFinite(single) ? single : 0);

  /** How high what is said can go, and how much of that is the way out at the top. */
  let room = $state({ high: Infinity, last: 1 });
  const reach: Attachment<HTMLElement> = (node) => resized(() => { room = { high: node.offsetHeight, last: (node.firstElementChild as HTMLElement).offsetHeight }; }, node);

  /** How far someone has scrolled back, in px from the newest. */
  let back = $state(0), scroller = $state<HTMLElement>();
  /** Where every line stands over the newest one, and which have been measured. */
  const stood = { under: new Map<string, number>(), known: new Set<string>() };
  const unders = $derived.by(() => { const all = new Map<string, number>(); let sum = 0; for (let i = lines.length - 1; i >= 0; i--) { const { id } = lines[i]!; all.set(id, sum); sum += highOf(id); } return { all, sum }; });
  // The oldest one still comes down clear of the way out.
  const most = $derived(open ? Math.max(0, unders.sum - (room.high - room.last)) : 0);
  // What comes in or changes below does not move what someone is reading.
  $effect.pre(() => {
    const now = unders.all;
    untrack(() => {
      const held = back ? rows.findLast(({ line, out }) => out && now.has(line.id) && (stood.under.get(line.id) ?? 0) >= back)?.line.id : undefined;
      if (held && open) back = Math.max(0, back + now.get(held)! - stood.under.get(held)!);
      stood.under = now;
    });
  });
  $effect.pre(() => { if (!open) back = 0; else if (back > most) back = most; });
  // One that grows to be answered comes down clear of the way out, as it grows.
  $effect.pre(() => { const id = about, top = id && open ? (unders.all.get(id) ?? 0) + highOf(id) - (room.high - room.last) : 0; untrack(() => { if (top > back) back = Math.min(top, most); }); });
  // The scroller only says how far. Everything stands where `back` puts it, so words and glass are never apart.
  $effect(() => { const top = most - back; if (scroller && Math.abs(scroller.scrollTop - top) > 1) scroller.scrollTo({ top, behavior: 'instant' }); });
  function scrolls() {
    const to = Math.min(most, Math.max(0, most - scroller!.scrollTop));
    if (!open || Math.abs(to - back) < 1 && to) return;
    flushSync(() => { back = to; });
    link.run(() => false);
  }
  /** What there is to see, and how far the lowest of it has gone down into the pill. It is in it by halfway, so no words lie over the line. */
  const sight = $derived.by(() => {
    if (!open) return { lines: fresh.filter(({ id }, i) => i >= fresh.length - FEW || lingers.has(id)).slice(-MOST), sunk: 0, lowest: 0 };
    const seen: ChatLine[] = [];
    let sunk = 0, lowest = 0;
    for (let i = lines.length - 1; i >= 0 && seen.length < MOST + Number(back > 0); i--) {
      const line = lines[i]!, under = unders.all.get(line.id)! - back, high = highOf(line.id);
      if (under >= room.high) break;
      if (under + high <= 0 && back) continue;
      if (!seen.length) { sunk = Math.max(0, -under); lowest = high ? Math.min(1, 2 * sunk / high) : 0; }
      seen.unshift(line);
    }
    return { lines: seen, sunk, lowest };
  });
  const wanted = $derived(sight.lines);
  let said = $state<HTMLElement>();
  // Before anything else hears of it, so whoever flows into the pill knows how far that is.
  $effect.pre(() => { said?.style.setProperty('--down', `${sight.sunk.toFixed(2)}px`); scroller?.style.setProperty('--length', `${most}px`); });

  /** Made while it is still one with the pill, out of it one step later, and gone once it is out at the top: it `rises` there. What nobody came to say flows back instead. `still`: it has pushed up what stands over it, and is as high as it is. */
  type Row = { line: ChatLine; out: boolean; up: boolean; still: boolean; rises: boolean };
  let rows = $state.raw<Row[]>([]), was = 0;
  $effect.pre(() => {
    const now = wanted, all = lines, at = back;
    untrack(() => {
      // Scrolled in or out of sight, it is simply there or not.
      const scrolled = open && at !== was && (at > 0 || was > 0);
      was = at;
      const ids = new Set(now.map(({ id }) => id)), place = new Map(all.map((line, i) => [line.id, i]));
      // Someone thought better of it: that one flows back from where it stands.
      rows.forEach(({ line }, i) => { if (!place.has(line.id)) place.set(line.id, i ? place.get(rows[i - 1]!.line.id)! + 0.5 : -1); });
      const kept = rows.filter(({ line }) => !scrolled || ids.has(line.id)).map((row) => ({ ...row, line: all[place.get(row.line.id) ?? -1] ?? row.line, out: row.out && (ids.has(row.line.id) || !row.line.writing), rises: row.out && !ids.has(row.line.id) && !row.line.writing }));
      const added = now.filter(({ id }) => !rows.some(({ line }) => line.id === id)).map((line) => ({ line, out: scrolled, up: scrolled, still: scrolled, rises: false }));
      rows = [...kept, ...added].sort((a, b) => (place.get(a.line.id) ?? -1) - (place.get(b.line.id) ?? -1));
      // Whatever would be one piece of glass too many is the oldest, which is out of sight by now.
      while (rows.length > MOST + 1 && rows.some(({ line }) => !ids.has(line.id))) { const oldest = rows.find(({ line }) => !ids.has(line.id)); rows = rows.filter((row) => row !== oldest); }
      if (now.length) void tick().then(() => {
        const ids = new Set(wanted.map(({ id }) => id));
        if (rows.some((row) => !row.out && ids.has(row.line.id))) rows = rows.map((row) => (ids.has(row.line.id) ? { ...row, out: true, up: true } : row));
      });
    });
  });
  const joined = (id: string) => { rows = rows.filter(({ line, out }) => out || line.id !== id); };

  const there = $derived((shown || open || rows.length > 0) && !(aside && screen.narrow));
  const risen = (id: string) => { if (rows.some(({ line, rises }) => rises && line.id === id)) rows = rows.filter(({ line }) => line.id !== id); };
  const stands = (id: string) => { rows = rows.map((row) => (row.line.id === id && row.up ? { ...row, still: true } : row)); };
  /** The pill has stepped aside, and what is said stands at the edge by itself. */
  let away = $state(untrack(() => !shown && !open));
  // It waits for what is still one with it. Once gone it stays gone, whoever leaves after that.
  $effect.pre(() => { if (shown || open) away = false; else if (rows.every(({ out }) => out)) away = true; });
  /** Something stands on its way out, or goes there. */
  const tall = $derived(rows.some(({ rises }) => rises) || rows.reduce((sum, { line }) => sum + (highs[line.id] ?? 0), 0) - sight.sunk > room.high - room.last);

  /** The keyboard of a phone only comes up in the same breath as the press. */
  function write() { if (!open) before = document.activeElement; flushSync(() => { open = true; picking = false; about = undefined; }); input?.focus(); }
  function pick() { if (!open) before = document.activeElement; straight = !open; about = undefined; open = picking = true; }
  /** Who had the keyboard before, and gets it back. And whether there was no line to write in first. */
  let before: Element | null = null, straight = false;
  /** In the message itself, and a second press leaves it. */
  const answer = (line: ChatLine) => { about = about === line.id ? undefined : line.id; };
  function close() {
    const had = !!root?.contains(document.activeElement);
    open = picking = false; about = undefined;
    if (had) void tick().then(() => { const to = before instanceof HTMLElement && before.isConnected && before !== document.body ? before : home?.querySelector<HTMLElement>('button.under'); to?.focus({ preventScroll: true }); });
  }
  function send() {
    if (!text) return;
    const words = text, seen = (back ? lines.slice(-FEW) : wanted).map(({ id }) => id);
    draft = '';
    // Only the line goes. What was in sight stays as long as anything that is said, and this comes under it.
    lingers = new Set(seen);
    stay(seen);
    old = new Set([...old].filter((id) => !lingers.has(id)));
    close();
    onsend(words);
  }
  /** The middle of what was pressed, and for what a friend feels a place clear of what is being said. */
  let from: Element | undefined;
  const middle = (node: Element, across = 0.5) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x: x + width * across, y: y + height / 2 }; };
  const setsOff = (one: Felt) => (!one.from && from?.isConnected ? middle(from) : home && middle(home, open ? (at === 'left' ? 0.85 : 0.15) : at === 'left' ? 2 : -1));

  // The keyboard of a phone lies over the page without the page getting any smaller.
  let keyboard = $state(0);
  $effect(() => {
    const view = window.visualViewport;
    if (!view || !open) return void (keyboard = 0);
    // Zoomed in, the same numbers say something else.
    const read = () => { keyboard = view.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)); }, stop = new AbortController();
    for (const name of ['resize', 'scroll']) view.addEventListener(name, read, { signal: stop.signal, passive: true });
    read();
    return () => stop.abort();
  });
  function feel(event: MouseEvent, sign: string) {
    from = event.currentTarget as Element;
    onreact(sign);
  }
  function feelAbout(line: ChatLine, sign: string) {
    const row = document.activeElement?.closest('.row');
    onreact(sign, line);
    about = undefined;
    if (row && root?.contains(row)) row.querySelector<HTMLElement>('button.under')?.focus({ preventScroll: true });
  }
  const press = () => (sends ? send() : view === 'pick' ? write() : pick());
  function key(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (text) send(); else close();
  }
  function step(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !(open || about)) return;
    event.preventDefault();
    event.stopPropagation();
    if (about) about = undefined; else if (picking && !straight) write(); else close();
  }
  function shortcut(event: KeyboardEvent) {
    if (!keys || (aside && screen.narrow) || event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    const on = event.target as Element, name = event.key.toLowerCase();
    if (on.closest('input, textarea, [contenteditable], [role=menu], [role=dialog]') || (name === 'enter' && on.closest('button, a'))) return;
    if (name === 'r') { if (view === 'pick') close(); else { pick(); void tick().then(() => root?.querySelector<HTMLElement>('.pick button')?.focus({ preventScroll: true })); } }
    else if (name === 'c' || (name === 'enter' && !event.shiftKey)) write();
    else return;
    event.preventDefault();
  }
</script>

<!-- A press anywhere else closes it. Escape first leaves the reactions. -->
<svelte:window onpointerdown={(event) => { if ((open || about) && event.target instanceof Node && !root?.contains(event.target)) close(); }} onkeydowncapture={step} onkeydown={shortcut} />

<div class="chat" data-at={at} inert={!there} bind:this={root} {@attach follow('--above', () => Math.max(above, keyboard), 'refocus')} {@attach follow('--aside', () => Number(aside && at === 'right' && !screen.narrow), 'push', '')} {@attach follow('--railed', () => Number(side.rail && !side.over && at === 'right'), 'push', '')} {@attach focus(() => there)}>
  <div class="room" {@attach reach}><div></div></div>
  <div class="scroll" class:open bind:this={scroller} onscroll={scrolls}><div class="sight"><Fade edge="top" late="long" blurs={tall}><div class="stand"><Group>
    <div class="all" {@attach share('--sunk', () => away, 'push')}>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (between what is said a press closes it, as it does anywhere else. Escape does so too) -->
      <div class="said" role="log" aria-label="Chat" aria-live={back ? 'off' : undefined} bind:this={said} onclick={({ target, currentTarget }) => { if (target === currentTarget) close(); }} {@attach (node) => pointed(node, (is) => { over = is; })}>
        {#each rows as { line, out, up, still, rises }, i (line.id)}
          <!-- By itself, so that a change to the line doesn't make it lose its height and spring back to it. -->
          {@const id = line.id}
          <div class="row" class:still {@attach follow('--high', () => (up ? highs[id] ?? 0 : 0), 'push', 'px', { there: () => stands(id) })}>
            <div class="line" inert={rises} {@attach measure(id)} {@attach follow('--rise', () => Number(rises), 'refocus', '', { there: () => risen(id) })}><Bubble {line} {you} {at} connected={!out || (i === rows.length - 1 && sight.lowest)} reactions={about === id ? reactions : undefined} onreact={(sign) => feelAbout(line, sign)} onjoin={() => joined(id)} onclick={() => answer(line)} /></div>
          </div>
        {/each}
      </div>
      <div class="foot">
        <div bind:this={home}><Surface material="glass" size="panel" shape="pill" nest holds connected={away} label={open ? 'Write' : ['Chat', unseen && `${unseen} new`].filter(Boolean).join(', ')} expanded={open} onclick={() => { if (view === 'pick') return; write(); }}>
          <div class="in">
            <Swap id={view} what={{ view }} fit>{#snippet children({ view })}
              {#if view === 'rest'}<div class="rest" data-ends>{#if unseen}<Badge icon="chat" count={unseen} />{:else}<Icon name="chat" />{/if}</div>
              {:else if view === 'write'}<div class="write" data-ends><textarea rows="1" aria-label={hint} placeholder={hint} enterkeyhint="send" bind:value={draft} bind:this={input} onkeydown={key}></textarea></div>
              {:else}<div class="pick" role="group" aria-label="React">{#each reactions as { sign, label } (sign)}<span>{@render one(sign, label)}</span>{/each}</div>{/if}
            {/snippet}</Swap>
            <div class="end" {@attach share('--end', () => open, 'push')}><Button bare icon={view === 'pick' ? 'chat' : sends ? 'send' : 'smile'} label={view === 'pick' ? 'Write' : sends ? 'Send' : 'React'} tinted={sends} tone={sends ? 'success' : undefined} onclick={press} /></div>
          </div>
        </Surface></div>
      </div>
    </div>
  </Group></div></Fade></div><div class="length"></div></div>
</div>
{#snippet one(sign: string, label: string)}<Button bare material="none" {sign} {label} onclick={(event) => feel(event, sign)} />{/snippet}
<Rise all={felt} {you} from={setsOff} {ongone} />

<style>
  .chat {
    --above: 0px; --aside: 0; --railed: 0;
    /* As wide as a panel, or as a phone has room for, without the space round what is in it. */
    --most: min(var(--size-panel), 100vw - 2 * var(--space-edge));
    position: absolute;
    bottom: 0;
    --under: max(calc(var(--space-edge) + var(--above)), env(safe-area-inset-bottom));
    width: calc(var(--most) + 2 * var(--space-edge));
    height: min(100%, calc(var(--size-panel) + var(--height-row) + var(--under)));
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  /* As far from what is in the side as from the edge. */
  [data-at='right'] { right: 0; translate: calc(-1 * var(--aside) * (var(--width-side) - var(--space-edge)) - var(--railed) * (var(--space-edge) + var(--size-control))); }
  [data-at='left'] { left: 0; }
  .all, .said, .row, .foot { grid-template-columns: minmax(0, 1fr); }
  .stand { display: grid; align-content: end; height: 100%; padding: 0 var(--space-edge) var(--under); }
  /* What is said has this much, and the blur's reach of it is the way out. */
  .room { position: absolute; inset: 0 0 calc(var(--under) + var(--height-row)); visibility: hidden; }
  .room > div { height: calc(var(--reach-blur) + var(--size-control)); }
  /* It says how far, and what there is to see stays in the same place. */
  .scroll { --length: 0px; height: 100%; overflow: hidden; overscroll-behavior: contain; scrollbar-width: none; }
  .scroll.open { overflow-y: auto; }
  .length { height: var(--length); }
  .sight { position: sticky; top: 0; height: 100%; }
  .open .said { pointer-events: auto; }
  /* Without the pill what is said comes down to where that stood. */
  .all { --sunk: 0; display: grid; width: var(--most); margin-block-end: calc(-1 * var(--sunk) * (var(--size-control) + var(--space-gap))); }
  .said { --down: 0px; display: grid; margin-block-end: calc(-1 * var(--down)); }
  [data-at='right'] :is(.said, .foot) { justify-items: end; }
  [data-at='left'] :is(.said, .foot) { justify-items: start; }
  /* It is nothing at first and pushes the others up as it comes. What is in it hangs from its top, so it starts out in the pill. */
  .row { --high: 0px; container-type: inline-size; display: grid; width: 100%; height: var(--high); justify-items: inherit; }
  .row.still { height: auto; }
  /* Done, it goes up as far as anything said can stand, through the way out. */
  .line { --rise: 0; translate: 0 calc(-1 * var(--rise) * (var(--size-panel) + var(--height-row))); height: max-content; max-width: 100%; padding-block-end: var(--space-gap); }
  .foot { display: grid; }
  .in { display: flex; align-items: end; }
  /* One control high at rest, as the pill in the other corner. */
  .rest { --outer-height: calc(var(--size-control) - 2 * var(--space-nest)); --outer-ink: var(--space-tight); display: flex; align-items: center; gap: var(--space-nest); height: var(--outer-height); }
  .write, .pick { display: flex; align-items: center; width: calc(var(--most) - var(--size-control) - 3 * var(--space-nest)); min-height: var(--size-control); }
  .pick { justify-content: space-between; }
  /* A whole control in the line. At rest it is as big as your picture in the other corner, with as little round it. */
  .end { --end: 0; --less: calc((1 - var(--end)) * var(--space-tight)); --outer-height: calc(var(--size-control) - 2 * var(--less)); flex: none; margin-block: calc(-1 * var(--less)); margin-inline: var(--space-nest) calc(-1 * var(--less)); }
  /* The button stands at the edge the pill does, under the pictures. */
  [data-at='left'] .in { flex-direction: row-reverse; }
  [data-at='left'] .end { margin-inline: calc(-1 * var(--less)) var(--space-nest); }
  textarea { flex: 1; min-width: 0; max-height: calc(2 * var(--size-control)); margin-block: 0; padding: 0; border: 0; outline: none; background: none; color: inherit; font: var(--text-body); appearance: none; resize: none; field-sizing: content; overscroll-behavior: contain; scrollbar-width: none; pointer-events: auto; }
  ::placeholder { color: inherit; opacity: 1; }
</style>
