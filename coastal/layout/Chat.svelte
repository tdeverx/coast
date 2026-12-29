<!--
  A chat over whatever is on the screen. At rest it is a small pill in a corner. Pressed, the same glass opens into a line to write in, and
  what you send splits off from it and goes up. What others say comes out of it too, open or not, and after a while it goes on up and out.
  One more button of glass stands in it, open or not: it turns the line into reactions, and with something written it sends that.
  What goes up goes out of focus at the top, and only that: what is behind it stays as it is. Open, it scrolls back to what was said before,
  and what goes down flows into the pill it came from.
  Over a film the same pill holds its controls, small or in one wide row, and on a page that goes along something its bar, always all of it, and one more button swaps those for the chat and back. The time and the picture someone goes to on the line come out over it, and so does what its buttons open.
-->
<script lang="ts">
  import { flushSync, tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Badge from '../elements/Badge.svelte';
  import Bubble from '../elements/Bubble.svelte';
  import Button from '../elements/Button.svelte';
  import { reactions as usual, sent, type ChatLine, type Felt, type Reaction, type Who } from '../elements/chat';
  import Icon from '../elements/Icon.svelte';
  import Media from '../elements/Media.svelte';
  import { placeIn, skippable } from '../elements/playing';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Fade from '../materials/Fade.svelte';
  import { runsOutBlurred } from '../materials/materials';
  import Group from '../materials/Group.svelte';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import Rise from '../effects/Rise.svelte';
  import Swap from '../materials/Swap.svelte';
  import { screen } from '../tokens/screen';
  import { innerWidth } from 'svelte/reactivity/window';
  import { useAside } from './aside.svelte';
  import Controls from './Controls.svelte';
  import { Feed, MOST } from './feed.svelte';
  import { lasts, waits } from '../tokens/hands';
  import { Drop, pass, type Held } from './hands.svelte';

  let { lines, player, alone = false, you, felt = [], open = $bindable(false), shown = true, at = 'right', aside = false, above = 0, keys = false, hint = 'Say something', reactions = usual, onsend, onreact, onremove, ongone }: {
    /** Everything said, the newest last. What someone is still writing stands after that, with `writing`. */
    lines: ChatLine[];
    /** What has the whole screen, so the pill holds its controls too. Its `hands` go to the `FullPlayer` as well. Leave it out and it is only a chat. */
    player?: Held;
    /** There is nobody to talk to, so only the controls are left. */
    alone?: boolean;
    /** You, for the picture beside what you say. */
    you?: Who;
    /** Reactions to what is on the screen, from everyone. A new one rises. */
    felt?: Felt[];
    /** There is a line to write in. */
    open?: boolean;
    /** Lets the pill step aside, like when a film hides its controls. What someone says still comes, without the pill. */
    shown?: boolean;
    /** The corner it lives in, or the middle. A person may want another one. */
    at?: 'right' | 'left' | 'middle';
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
    /** Someone wants a line gone for good. It is offered on a line that `removes`, left of the reactions to it. The app asks whether they are sure, and takes it out of `lines`. */
    onremove?: (line: ChatLine) => void;
    /** This one has risen out of sight. Take it out of `felt`. */
    ongone: (felt: Felt) => void;
  } = $props();
  const { focus, follow, share } = useMotion(), link = useLink(), side = useAside();

  let picking = $state(false), draft = $state(''), about = $state<string>(), root = $state<HTMLElement>(), input = $state<HTMLTextAreaElement>(), home = $state<HTMLElement>(), over = $state(false);
  const text = $derived(draft.trim()), view = $derived(!open || alone ? 'rest' : picking ? 'pick' : 'write'), sends = $derived(view === 'write' && !!text);

  // The controls: all of them once the pill is pressed, until a press anywhere else or until they leave.
  let grown = $state(false);
  // A page's bar is a part of the page: always all of it, also beside an open side.
  const going = $derived(player?.playing.kind === 'page');
  // The controls let go of the line as they go, and by then there may be no player any more. So they keep the last one.
  let latest: Held | undefined;
  const kept = $derived(player ? (latest = player) : latest);
  const hands = $derived(player?.hands), held = $derived(!!player && (!aside || going));
  const all = $derived(held && view === 'rest' && (going || (!!hands?.there && grown)));
  const row = $derived(all ? player?.pages?.find(({ id, as }) => as === 'row' && id === hands?.page) : undefined);
  const form = $derived(view !== 'rest' || !held ? view : row ? 'row' : all ? 'all' : 'basic'), plays = $derived(form === 'all' || form === 'basic' || form === 'row');
  // The way out of what plays is a button of its own at the very end, only with all the controls. On a phone in company there is no room for it, and the way out is in the hub.
  const leaves = $derived(!!player && !going && !(screen.phone && !alone)), quits = $derived(form === 'all');
  const place = $derived(at), edge = $derived(place === 'left' ? 'left' : 'right');
  $effect(() => { const to = hands; if (!to || !all) return; return () => { to.page = undefined; }; });
  $effect(() => { if (hands && (!hands.there || !plays)) { grown = false; hands.keys = false; } });
  // In the middle, or on a phone, it stands over the subtitles.
  $effect(() => { if (hands) hands.talks = (open || feed.rows.length > 0) && (place === 'middle' || screen.narrow); });
  // What chooses in the bar and its panel are one thing: they go once a mouse has left both, unless it is in a menu of theirs or still holds something.
  let strayed = $state(false), down = false;
  $effect(() => {
    if (!strayed || !opened?.choices) return;
    const timer = setInterval(() => { if (hands && !down && !hands.holds && !document.querySelector('[role=menu]')) hands.page = undefined; }, waits.leaves);
    return () => clearInterval(timer);
  });
  const pressing: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    node.addEventListener('focusin', ({ target }) => { const to = hands, is = (target as Element).matches(':focus-visible'); if (to && plays) queueMicrotask(() => { to.keys = is; }); }, { signal });
    node.addEventListener('focusout', () => { const to = hands; if (to) queueMicrotask(() => { to.keys = false; }); }, { signal });
    node.addEventListener('pointerdown', () => { down = true; }, { signal, capture: true });
    for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => { down = false; }, { signal, capture: true });
    const off = pointed(node, (is) => { strayed = !is; });
    return () => { stop.abort(); off(); };
  };
  /** Pressed with the keyboard, that stays in it: what was pressed is gone once all of it is there. */
  async function grow() {
    const had = !!home?.querySelector('button.under:focus-visible');
    // It can be there before the rest of the player is.
    hands?.wake?.(); await tick();
    grown = true;
    if (had) { await tick(); home?.querySelector<HTMLElement>('.play button')?.focus(); }
  }
  // What comes out over it: the place someone goes to on the line, and what a button opens.
  const paper = $derived(player?.playing.kind === 'book');
  const ahead = new Drop<ReturnType<typeof placeIn> & { spot: number }>(), sheet = new Drop<NonNullable<Held['pages']>[number]>();
  const aim = $derived(all && !hands?.page ? hands?.moving ?? hands?.pointing : undefined), opened = $derived(all ? player?.pages?.find(({ id }) => id === hands?.page) : undefined);
  $effect.pre(() => { const seconds = aim, now = player?.playing; untrack(() => ahead.set(seconds === undefined || !now ? undefined : { ...placeIn(now, seconds), spot: seconds })); });
  $effect.pre(() => { const next = opened?.as === 'row' ? undefined : opened; untrack(() => sheet.set(next)); });
  // A way past an intro and the like, for as long as that is on. The controls have it among them, see `Controls`. With the chat in the pill it is a button of its own, beside the pill, on the side that has room, and without any there it comes out of the top, and waits for what else does.
  const aid = new Drop<{ label: string; end: number; last?: true; beside: boolean }>(), past = $derived(player && !player.host && !going ? skippable(player.playing, !!player.onskip) : undefined), label = $derived(past?.label), end = $derived(past?.end), last = $derived(past?.last), news = $derived(past && `${player!.playing.id} ${past.start}`);
  let offering = $state(false), wide = $state(0);
  // It brings the pill along at first. After that the two come and go together.
  $effect.pre(() => { if (!news) return; offering = true; const waits = setTimeout(() => { offering = false; }, lasts.read * 1000); return () => { clearTimeout(waits); offering = false; }; });
  const up = $derived(shown || open || offering);
  $effect(() => { const to = hands; if (!to) return; to.offers = offering && held; return () => { to.offers = false; }; });
  const beside = $derived.by(() => {
    if (screen.narrow || !root) return false;
    const size = (name: string) => parseFloat(getComputedStyle(root!).getPropertyValue(name)), room = (innerWidth.current ?? 0) - 2 * size('--space-edge');
    return !all || room - 2 * size('--size-panel') >= wide + size('--space-gap');
  });
  /** Where it stands now. */
  const aids = $derived(aid.what?.beside);
  $effect.pre(() => {
    const next = label && end !== undefined && up && held && form !== 'basic' && form !== 'all' && form !== 'row' && (beside || !(opened || aim !== undefined)) ? { label, end, last, beside } : undefined, now = aids;
    // To its other place it goes through the pill.
    untrack(() => aid.set(now !== undefined && next && now !== next.beside ? undefined : next));
  });
  /** A panel stands over what chose it. */
  const spotted: Attachment<HTMLElement> = (node) => node.style.setProperty('--spot', `${(sheet.what?.choices && hands?.spot) || 0}px`);
  const aided: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; node.closest<HTMLElement>('.one')?.style.setProperty('--its', `${wide}px`); }, node);
  let tallest = $state(0), size = $state({ wide: 0, high: 0 });
  const sized: Attachment<HTMLElement> = (node) => resized(() => { tallest = node.offsetHeight; }, node), broad: Attachment<HTMLElement> = (node) => resized(() => { size = { wide: node.offsetWidth, high: node.offsetHeight }; }, node);
  $effect(() => { const to = hands; if (!to) return; to.shows = !!ahead.what; return () => { to.shows = false; }; });
  /** Right over that place, in the same frame as the hand, and never past the ends of the pill. */
  const placed: Attachment<HTMLElement> = (node) => {
    const what = ahead.what, line = hands?.line, now = player?.playing;
    if (!what || !line || !home || !now || !size.wide) return;
    const track = line.getBoundingClientRect(), whole = home.getBoundingClientRect(), pill = line.closest('.one')!.getBoundingClientRect(), share = now.length ? what.spot / now.length : 0;
    const left = Math.min(pill.right - size.wide, Math.max(pill.left, track.left + share * track.width - size.wide / 2)) - whole.left;
    node.style.setProperty('--ahead', `${left.toFixed(2)}px`);
    link.run(() => false);
  };
  /** What is said makes way for all of the controls, and whatever stands over them hears how high they are. */
  let taller = 0;
  const high: Attachment<HTMLElement> = (node) => resized(() => {
    const now = node.offsetHeight, size = getComputedStyle(node), more = Math.max(0, now - parseFloat(size.getPropertyValue('--size-control')) - 2 * parseFloat(size.getPropertyValue('--space-nest')));
    // Only what is over a row, and only when that changes: everything in here is read again for the glass each time.
    if (more !== taller) root?.style.setProperty('--more', `${(taller = more)}px`);
    if (hands) hands.high = now + (parseFloat(getComputedStyle(node.closest('.stand')!).paddingBottom) || 0);
  }, node);

  /** One less with something beside the pill, which is glass as well. */
  const many = $derived(MOST - Number(!!aid.what));
  /** A finger is on this one, from there until it has become a press or something else. */
  let pressed = $state<string>();
  /** This one stays where it is, and by itself: one with the pill it could not be pressed. */
  const holds = $derived(about ?? pressed);
  // What is said: which of it is in sight, for how long, and how far someone has scrolled back.
  const feed = new Feed({ lines: () => lines, open: () => open, over: () => over, about: () => about, holds: () => holds, many: () => many, link });

  const there = $derived((up || feed.rows.length > 0) && !(aside && screen.narrow));
  /** The pill has stepped aside, and what is said stands at the edge by itself. */
  let away = $state(untrack(() => !up));
  // It waits for what is still one with it. Once gone it stays gone, whoever leaves after that.
  $effect.pre(() => { if (up) away = false; else if (feed.rows.every(({ out }) => out)) away = true; });

  /** The keyboard of a phone only comes up in the same breath as the press. */
  function write() { if (!open) before = document.activeElement; flushSync(() => { open = true; picking = false; about = undefined; }); input?.focus(); }
  /** The controls again, all of them: whoever pressed it is there. */
  async function control() {
    open = picking = false; about = undefined;
    // The player kept them away while someone was writing.
    await tick(); hands?.wake?.(); await tick();
    grown = true;
  }
  function pick() { if (!open) before = document.activeElement; straight = !open; about = undefined; open = picking = true; }
  /** Who had the keyboard before, and gets it back. And whether there was no line to write in first. */
  let before: Element | null = null, straight = false;
  const lets = () => { pressed = undefined; };
  const touched = (id: string): Attachment<HTMLElement> => (node) => { const on = ({ target }: Event) => { if (node.firstElementChild?.contains(target as Node)) pressed = id; }; node.addEventListener('pointerdown', on); return () => node.removeEventListener('pointerdown', on); };
  $effect(() => {
    if (!pressed) return;
    const stop = new AbortController(), { signal } = stop;
    let late: ReturnType<typeof setTimeout> | undefined;
    // The press itself comes a moment after the finger is up, and not at all when it went elsewhere.
    addEventListener('pointerup', () => { late = setTimeout(lets, waits.leaves); }, { signal });
    addEventListener('click', lets, { signal });
    addEventListener('pointercancel', lets, { signal });
    return () => { stop.abort(); clearTimeout(late); };
  });
  /** A press beside what is said, or between it, closes it like one anywhere else. A row is as wide as all of it, so only the glass counts as said, also while it is one with the pill and hears no press. */
  const passes = ({ target }: MouseEvent) => { const glass = (target as Element).closest('.line')?.firstElementChild; if (!pressed && !glass?.contains(target as Node) && !glass?.matches('[inert]')) close(); };
  /** In the message itself, and a second press leaves it. */
  const answer = (line: ChatLine) => { about = about === line.id ? undefined : line.id; };
  function close() {
    // Over a film the keyboard goes back at once, or it would stay with the controls that come in place of the line.
    if (hands && home?.contains(document.activeElement)) (before instanceof HTMLElement && before.isConnected && before !== document.body && !home.contains(before) ? before : hands.home)?.focus({ preventScroll: true });
    const had = !!root?.contains(document.activeElement);
    open = picking = false; about = undefined;
    if (had) void tick().then(() => { const to = before instanceof HTMLElement && before.isConnected && before !== document.body ? before : hands?.home ?? home?.querySelector<HTMLElement>('button.under'); to?.focus({ preventScroll: true }); });
  }
  function send() {
    if (!text) return;
    const words = text;
    draft = '';
    // Only the line goes. What was in sight stays as long as anything that is said, and this comes under it.
    feed.sent();
    close();
    onsend(words);
  }
  /** The middle of what was pressed, and for what a friend feels a place clear of what is being said. */
  let from: Element | undefined;
  const middle = (node: Element, across = 0.5) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x: x + width * across, y: y + height / 2 }; };
  const setsOff = (one: Felt) => {
    if (!one.from && from?.isConnected) return middle(from);
    if (!home) return;
    const { left, right, height } = home.getBoundingClientRect();
    // by hand: over the round end of the pill
    return open || all ? middle(home, edge === 'left' ? 0.85 : 0.15) : { x: edge === 'left' ? right + height : left - height, y: middle(home).y };
  };

  // The keyboard of a phone lies over the page without the page getting any smaller.
  let keyboard = $state(0);
  $effect(() => {
    const view = window.visualViewport;
    if (!view || !open) return void (keyboard = 0);
    // Zoomed in, the same numbers say something else. by hand: zoomed in by hand, not a keyboard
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
    if (!sent(event)) return;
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
    if (!keys || alone || (aside && screen.narrow) || event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
    const on = event.target as Element, name = event.key.toLowerCase();
    if (on.closest('input, textarea, [contenteditable], [role=menu], [role=dialog]') || (name === 'enter' && on.closest('button, a'))) return;
    if (name === 'r') { if (view === 'pick') close(); else { pick(); void tick().then(() => root?.querySelector<HTMLElement>('.pick button')?.focus({ preventScroll: true })); } }
    else if (name === 'c' || (name === 'enter' && !event.shiftKey)) write();
    else return;
    event.preventDefault();
  }
</script>

<!-- A press anywhere else closes it, but not one in a menu that one of its buttons opened. Escape first leaves the reactions. -->
<svelte:window onpointerdown={(event) => { if (grown && event.target instanceof Node && !home?.contains(event.target) && !(event.target instanceof Element && event.target.closest('[role=menu]'))) grown = false; if ((open || about) && event.target instanceof Node && !root?.contains(event.target)) close(); }} onkeydowncapture={step} onkeydown={shortcut} />

<div class="chat" class:held class:aided={!!aid.what} data-at={place} inert={!there} bind:this={root} {@attach follow('--above', () => Math.max(above, keyboard), 'refocus')} {@attach follow('--aside', () => Number(aside && place !== 'left' && !screen.narrow), 'push', '')} {@attach follow('--railed', () => Number(side.rail && !side.over && place === 'right'), 'push', '')} {@attach focus(() => there)}>
  <div class="room" {@attach feed.reach}><div></div></div>
  <div class="scroll" class:open bind:this={feed.scroller} onscroll={feed.scrolls}><div class="sight"><Fade edge="top" late stands={feed.room.last} blurs={runsOutBlurred() && feed.tall}><div class="stand"><Group down>
    <div class="all" {@attach share('--sunk', () => away, 'push')}>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (between what is said a press closes it, as it does anywhere else. Escape does so too) -->
      <div class="said" role="log" aria-label="Chat" aria-live={feed.back ? 'off' : undefined} bind:this={feed.said} onclick={passes} {@attach (node) => pointed(node, (is) => { over = is; })}>
        {#each feed.rows as { line, out, up, still, rises }, i (line.id)}
          <!-- By itself, so that a change to the line doesn't make it lose its height and spring back to it. -->
          {@const id = line.id}
          <!-- A share is only for one that is partly in the pill. Glass that has stood by itself takes any share, also none, for being in it, and then no press. -->
          <div class="row" class:still {@attach follow('--high', () => (up ? feed.highs[id] ?? 0 : 0), 'push', 'px', { there: () => feed.stands(id) })}>
            <div class="line" inert={rises} {@attach touched(id)} {@attach feed.measure(id)} {@attach follow('--rise', () => Number(rises), 'refocus', '', { there: () => feed.risen(id) })}><Bubble {line} {you} at={edge} connected={!out || (i === feed.rows.length - 1 && id !== holds && (feed.sight.lowest || (!still && 0)))} reactions={about === id ? reactions : undefined} onreact={(sign) => feelAbout(line, sign)} onremove={onremove && (() => { about = undefined; onremove(line); })} onjoin={() => feed.joined(id)} onclick={() => answer(line)} /></div>
          </div>
        {/each}
      </div>
      <div class="foot">
        <div class="home" bind:this={home} {@attach pressing} {@attach high}>
          {#if sheet.what}<div class="sheet" class:panel={sheet.what.as === 'panel'} inert={!sheet.out} {@attach spotted} {@attach follow('--sheet', () => (sheet.out ? tallest : 0), 'push', 'px')}><div class="up" {@attach sized}><Surface material="glass" size="panel" nest={sheet.what.as === 'panel' ? 'tight' : false} connected={!sheet.out} onjoin={sheet.joined}>
            <Swap fit="high" id={sheet.what.id} what={sheet.what}>{#snippet children(page)}<div class="page" role="group" aria-label={page.label}>{@render page.content?.()}</div>{/snippet}</Swap>
          </Surface></div></div>{/if}
          <div class="way" {@attach follow('--way', () => (ahead.out && feed.rows.length ? size.high : 0), 'push', 'px')}>{#if ahead.what}<div class="ahead" aria-hidden="true" inert {@attach broad} {@attach placed}><Surface material="glass" size="panel" nest fit connected={!ahead.out} onjoin={ahead.joined}>
            {#if ahead.what.art}<div class="shot" class:page={paper}><Media size="fill" shape={paper ? 'poster' : 'wide'} art={ahead.what.art} name="" /></div>{/if}
            <div class="when" class:short={!ahead.what.art}><Text lines={1} counts={!ahead.what.name}>{ahead.what.name ?? ahead.what.at}</Text>{#if ahead.what.name}<Text role="small" quiet counts>{ahead.what.at}</Text>{/if}</div>
          </Surface></div>{/if}</div>
          <div class="one" class:paired={aid.what?.beside} {@attach follow('--aid', () => Number(aid.out), 'push', '')}>
          {#if aid.what}<div class="aid" class:beside={aid.what.beside} inert={!aid.out}><div {@attach aided}><Button icon="skip" label={aid.what.label} connected={!aid.out} onjoin={aid.joined} onclick={() => player && pass(player, aid.what!)} /></div></div>{/if}
          <Surface material="glass" size="panel" shape="pill" nest holds anchored={!!player} connected={away} interactive={form !== 'all' && form !== 'row'} label={open ? 'Write' : held ? 'Controls' : ['Chat', feed.unseen && `${feed.unseen} new`].filter(Boolean).join(', ')} expanded={open || all} onclick={() => { if (held && !open) grow(); else if (view !== 'pick') write(); }}>
          <div class="in">
            <Swap id={form === 'row' ? `row ${row?.id}` : form === 'basic' && past ? 'past' : form} what={{ form, row, past: form === 'basic' || form === 'all' ? past : undefined }} fit shareWidth={!!player} stands={place}>{#snippet children({ form, past, row })}
              {#if form === 'all' || form === 'basic'}{#if player && kept}<Controls player={kept} all={form === 'all'} {past} at={place} social={!alone} {leaves} />{/if}
              {:else if form === 'row'}<div class="line-up" class:social={!alone} role="group" aria-label={row?.label}>{@render row?.content?.()}</div>
              {:else if form === 'rest'}<div class="rest" data-ends>{#if feed.unseen}<Badge icon="chat" count={feed.unseen} />{:else}<Icon name="chat" />{/if}</div>
              {:else if form === 'write'}<div class="write" data-ends><textarea data-line rows="1" aria-label={hint} placeholder={hint} enterkeyhint="send" bind:value={draft} bind:this={input} onkeydown={key}></textarea></div>
              {:else}<div class="pick" role="group" aria-label="React">{#each reactions as { sign, label } (sign)}<span>{@render one(sign, label)}</span>{/each}</div>{/if}
            {/snippet}</Swap>
            {#if player && (going ? player.play : player.playing.kind !== 'book')}{@const still = player.playing.kind === 'page' || player.playing.paused}<div class="play" inert={!plays || form === 'row' || !!player.host} {@attach share('--end', () => open || all, 'push')} {@attach focus(() => plays && form !== 'row' && !player.host, 'push')}><Button bare icon={still ? 'play' : 'pause'} label={still ? player.play ?? 'Play' : 'Pause'} disabled={!!player.host || player.off} onclick={player.onplay} /></div>{/if}
            {#if !alone || leaves}<div class="end" {@attach share('--end', () => open || all, 'push')} {@attach share('--apart', () => quits, 'push')} {@attach follow('--between', () => player?.hands.between, 'push')}>{#if !alone}{#if held && view !== 'pick'}<Button bare icon={plays ? 'chat' : 'sliders'} count={plays ? feed.unseen : 0} label={!plays ? 'Controls' : feed.unseen ? `Chat, ${feed.unseen} new` : 'Chat'} onclick={() => (plays ? write() : control())} />{/if}<Button bare icon={view === 'pick' ? 'chat' : sends ? 'send' : 'smile'} label={view === 'pick' ? 'Write' : sends ? 'Send' : 'React'} tinted={sends} tone={sends ? 'success' : undefined} onclick={press} />{/if}{#if leaves && player}<div class="leave" inert={!quits} {@attach share('--out', () => quits, 'push')}><div {@attach focus(() => quits, 'push')}><Button bare icon="exit" tinted danger label={player.playing.kind === 'book' ? 'Close' : player.host ? 'Leave' : 'Stop'} onclick={player.onstop} /></div></div>{/if}</div>{/if}
          </div>
        </Surface></div></div>
      </div>
    </div>
  </Group></div></Fade></div><div class="length"></div></div>
</div>
{#snippet one(sign: string, label: string)}<Button bare material="none" {sign} {label} onclick={(event) => feel(event, sign)} />{/snippet}
<Rise all={felt} {you} from={setsOff} {ongone} />

<style>
  .chat {
    --above: 0px; --aside: 0; --railed: 0; --more: 0px;
    /* As wide as a panel, or as a phone has room for, without the space round what is in it. */
    --most: min(var(--size-panel), var(--width-page));
    --broad: var(--most);
    /* What is said goes up as high as this, a panel and a half. */
    --tall: var(--width-read);
    /* What stands at the end of it, once it is open. */
    --ends: var(--size-control);
    position: absolute;
    bottom: 0;
    --under: max(calc(var(--space-edge) + var(--above)), env(safe-area-inset-bottom));
    width: calc(var(--broad) + 2 * var(--space-edge));
    height: min(100%, calc(var(--tall) + var(--height-row) + var(--more) + var(--under)));
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  .held { --broad: min(var(--width-wide), var(--width-page) - var(--aside) * var(--width-side)); --ends: calc(2 * var(--size-control) + var(--space-tight)); }
  /* Room for what stands beside the pill, on both sides so the middle stays the middle. */
  .aided { width: min(100vw, var(--broad) + var(--size-panel)); }
  /* As far from what is in the side as from the edge. */
  [data-at='right'] { right: 0; translate: calc(-1 * var(--aside) * (var(--width-side) - var(--space-edge)) - var(--railed) * (var(--space-edge) + var(--size-control))); }
  [data-at='left'] { left: 0; }
  /* In the middle of what the side leaves. */
  [data-at='middle'] { left: calc(100% / 2); translate: calc(-100% / 2 - var(--aside) * var(--width-side) / 2); }
  .all, .said, .row, .foot { grid-template-columns: minmax(0, 1fr); }
  .stand { display: grid; grid-template-columns: minmax(0, 1fr); align-content: end; height: 100%; padding: 0 var(--space-edge) var(--under); }
  /* What is said has this much, and the upper two thirds of it are the way out. */
  .room { position: absolute; inset: 0 0 calc(var(--under) + var(--height-row) + var(--more)); visibility: hidden; }
  /* by hand: two thirds of what is there */
  .room > div { height: calc(100% * 2 / 3); }
  /* It says how far, and what there is to see stays in the same place. */
  .scroll { --length: 0px; height: 100%; overflow: hidden; overflow-anchor: none; overscroll-behavior: contain; scrollbar-width: none; }
  .scroll.open { overflow-y: auto; }
  .length { height: var(--length); }
  /* Only the length can be scrolled, not what grows in here. */
  .sight { position: sticky; top: 0; height: 100%; overflow: clip; }
  .open .said { pointer-events: auto; }
  /* Without the pill what is said comes down to where that stood. */
  .all { --sunk: 0; display: grid; width: 100%; margin-block-end: calc(-1 * var(--sunk) * (var(--size-control) + var(--space-gap))); }
  .said { --down: 0px; display: grid; width: var(--most); margin-block-end: calc(-1 * var(--down)); }
  [data-at='right'] :is(.all, .said, .foot) { justify-items: end; }
  [data-at='left'] :is(.all, .said, .foot) { justify-items: start; }
  [data-at='middle'] :is(.all, .said, .foot) { justify-items: center; }
  /* It is nothing at first and pushes the others up as it comes. What is in it hangs from its top, so it starts out in the pill. */
  .row { --high: 0px; display: grid; width: 100%; height: var(--high); justify-items: inherit; }
  .row.still { height: auto; }
  /* Done, it goes up as far as anything said can stand, through the way out. */
  .line { --rise: 0; translate: 0 calc(-1 * var(--rise) * (var(--tall) + var(--height-row))); height: max-content; max-width: 100%; padding-block-end: var(--space-gap); }
  .foot { display: grid; }
  .in { position: relative; display: grid; }
  /* One control high at rest, as the pill in the other corner. */
  .rest { --outer-height: var(--size-control-small); --outer-ink: var(--space-tight); display: flex; align-items: center; gap: var(--space-nest); height: var(--outer-height); }
  .write, .pick { display: flex; align-items: center; width: calc(var(--most) - 2 * var(--space-nest)); min-height: var(--size-control); }
  /* The button at the end stands over this. */
  .rest { padding-inline-end: calc(var(--size-control) - var(--space-tight)); }
  .write, .pick { padding-inline-end: calc(var(--ends) + var(--space-nest)); }
  .pick { justify-content: space-between; }
  /* Six of them take all of it, so there the way back is through the line. */
  .held .pick { --ends: var(--size-control); }
  /* Whole controls in the line. At rest it is as big as your picture in the other corner, with as little round it. */
  .end, .play { --end: 0; --less: calc((1 - var(--end)) * var(--space-tight)); --outer-height: calc(var(--size-control) - 2 * var(--less)); position: absolute; inset: auto calc(-1 * var(--less)) calc(-1 * var(--less)) auto; }
  /* Among all of the controls they stand as far apart as those do. */
  .end { --apart: 0; --between: var(--space-gap); --wider: calc(var(--apart) * (var(--between) - var(--space-tight))); display: flex; gap: var(--space-tight); }
  .end > :global(:not(:first-child, .leave)) { margin-inline-start: var(--wider); }
  /* The way out, at the very end, only while the controls are all there. It has no room until then, so the others stand where they always do. */
  .leave { --out: 0; flex: none; display: flex; justify-content: end; width: calc(max(0, var(--out)) * (var(--outer-height) + var(--space-tight) + var(--wider))); margin-inline-start: calc(-1 * var(--space-tight)); }
  .leave > div { opacity: 0; visibility: hidden; }
  /* The button stands at the edge the pill does, under the pictures. */
  /* At the other end, in the room the controls leave for it. */
  .play { right: auto; left: calc(-1 * var(--less)); opacity: 0; visibility: hidden; }
  .home, .one { position: relative; display: grid; justify-items: inherit; }
  /* Both start out in the pill, and come up out of its top. */
  .sheet { --sheet: 0px; --spot: 0px; position: relative; width: var(--broad); height: var(--sheet); }
  .panel { --wide-as: min(var(--size-panel), var(--broad)); width: var(--wide-as); margin-inline-start: clamp(0px, var(--spot) - var(--wide-as) / 2, var(--broad) - var(--wide-as)); }
  .line-up { width: calc(var(--broad) - 2 * var(--space-nest)); min-height: var(--size-control); }
  .line-up.social { --clear: calc(var(--ends) + var(--space-nest)); }
  .up { position: absolute; inset: 0 0 auto; padding-block-end: var(--space-gap); }
  /* What stands in it stands side by side. */
  .page { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: var(--space-nest); }
  /* A row of cards runs on to the edge of the glass. */
  .page:has(> :global(section)) { margin-inline: calc(-1 * var(--space-gap)); }
  .ahead { --ahead: 0px; position: absolute; left: var(--ahead); bottom: 0; width: max-content; padding-block-end: var(--space-gap); }
  /* Behind the pill until it is out, at the end that has room, and in the middle at the right. */
  .one { --aid: 0; --its: 0px; }
  /* In the middle the two stand there as one, so the pill makes room for it. */
  [data-at='middle'] .paired { translate: calc(var(--aid) * (var(--its) + var(--space-gap)) / -2); }
  .aid { --far: calc(var(--aid) * (100% + var(--space-gap))); height: calc(var(--aid) * (var(--size-control) + var(--space-gap))); }
  .aid.beside { position: absolute; inset: 0 auto 0 0; display: grid; align-items: center; height: auto; translate: calc(-1 * var(--far)); }
  .chat:not([data-at='right']) .aid.beside { inset: 0 0 0 auto; translate: var(--far); }
  .way { --way: 0px; position: relative; width: 100%; height: var(--way); }
  /* by hand: a picture that small still shows who is in it */
  .shot { width: calc(4 * var(--size-control)); aspect-ratio: var(--shape-wide); }
  /* by hand: a page of a book is higher than wide, so it takes three controls where a film takes four */
  .shot.page { display: block; width: calc(3 * var(--size-control)); margin: 0; aspect-ratio: var(--shape-poster); }
  .when { display: flex; align-items: baseline; gap: var(--space-nest); padding-block-start: var(--space-nest); white-space: nowrap; }
  .when > :global(:first-child) { min-width: 0; }
  .when > :global(:last-child:not(:first-child)) { flex: none; }
  /* The picture says how wide it is, whatever the part is called. */
  .shot + .when { contain: inline-size; }
  .short { padding-block-end: var(--space-nest); }
  textarea { pointer-events: auto; }
  ::placeholder { color: inherit; opacity: 1; }
</style>
