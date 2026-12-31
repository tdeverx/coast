<!-- One way it looks, on a screen of its own, with what the app itself hands over. Which one is in the address: `#full-song`. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Cell, Cells, Chat, Frame, FullPlayer, Hands, Page, Pill, Player, Section, Card, screen, type ChatLine, type Held, type Playing } from '../../coastal';
  import { album, june, morgan, titles } from '../../coastal/reference/made-up';
  import { wayBack } from '../../src/next/way-back';
  import { movieLine, setLine, showLine, wholeLine } from '../../src/next/title/lines';
  import { runLine } from '../../src/next/reading/words';
  import { scenes as all } from './scenes';
  import { artOf, episodes, issues, plays, scenes, set, world } from './uses';
  const scene = all.find(({ id }) => id === location.hash.slice(1)) ?? all[0]!, { where, of, as, party } = scene, hands = new Hands();
  const runs = plays[of], host = as === 'guest' ? june.name : undefined;
  let own = $state<Partial<Playing>>({ paused: false, ...(as?.startsWith('intro') && { at: 200 }), ...(as === 'loading' && { loading: true, at: 0 }), ...(as === 'wrong' && { wrong: 'The server doesn’t answer', paused: true }) });
  let volume = $state<number>(70), muted = $state(false), chosen = $state('Off'), look = $state<number>(), controls = $state(false), open = $state(false), pinned = $state(as !== 'closed'), over = $state(false), stopped = $state(false), aloft = $state(false);
  let lines = $state.raw<ChatLine[]>([]), number = 0;
  const now = $derived(runs && { ...runs, ...own }), song = of === 'song', heard = song || of === 'audiobook', reading = of === 'reading';
  // The hands of a book are its own, as nothing is played on the whole screen.
  if (where === 'page' || reading) hands.there = true;
  const seek = (at: number) => { own = { ...own, at }; }, flip = () => { own = { ...own, paused: !own.paused }; };
  const does = $derived({ id: of, name: 'Night Ferry', onplay: () => {} }), to = (at?: number) => { look = at; };
  const toPart = (by: number) => { const parts = runs?.chapters ?? [], at = parts.findLastIndex((one) => one.at <= now!.at); return () => seek(parts[Math.max(0, at + by)]?.at ?? 0); };
  const line = $derived.by((): Omit<Held, 'hands' | 'onstop'> | undefined => {
    if (where === 'mini' || !controls && where === 'full' && !reading && !now) return;
    if (now) return {
      playing: now, host, onplay: flip, onseek: seek, onback: heard || reading ? toPart(-1) : undefined, onskip: heard || reading ? toPart(1) : undefined,
      ...(!reading && { volume: screen.phone ? undefined : volume, muted, onvolume: (at: number) => { volume = at; muted = false; }, onmute: () => { muted = !muted; } }),
      // The same buttons in the same order as in the app.
      pages: reading ? [{ id: 'contents', icon: 'list', label: 'Contents', content: list }, { id: 'find', icon: 'search', label: 'Search', content: list }, { id: 'look', icon: 'uppercase', label: 'Text', content: list }]
        : of === 'audiobook' ? [{ id: 'chapters', icon: 'list', label: 'Chapters', content: list }, { id: 'sleep', icon: 'moon', label: 'Sleep timer', menu: words }]
        : song ? [{ id: 'lyrics', icon: 'subtitles', label: 'Lyrics', onclick: () => {} }, { id: 'queue', icon: 'list', label: 'Queue', content: list }, { id: 'sleep', icon: 'moon', label: 'Sleep timer', menu: words }]
        : screen.phone ? [{ id: 'flag', icon: 'flag', label: 'Report a problem', onclick: () => {} }, { id: 'set', icon: 'sliders', label: 'Subtitles, sound and quality', menu: words }, { id: 'queue', icon: 'list', label: 'Queue', content: list }]
        : [{ id: 'flag', icon: 'flag', label: 'Report a problem', onclick: () => {} }, { id: 'subtitles', icon: 'subtitles', label: 'Subtitles', menu: words }, { id: 'sound', icon: 'headphones', label: 'Sound', menu: words }, { id: 'quality', icon: 'hd', label: 'Quality', menu: words }, ...(party ? [] : [{ id: 'sleep', icon: 'moon' as const, label: 'Sleep timer', menu: words }]), { id: 'queue', icon: 'list', label: 'Queue', content: list }, { id: 'aloft', icon: 'aloft', label: 'Picture in picture', onclick: () => {} }],
    };
    const ends = (one: Omit<Held, 'hands' | 'onstop'>) => ({ ...one, pages: [...(one.pages ?? []), { id: 'ends', icon: 'clock' as const, label: 'When you finish', menu: words }] });
    if (of === 'movie') { const own = movieLine({ ...does, scenes, here: 2900, length: 6840, look, onlook: to }); return as === 'playing' ? { ...own, pages: [...(own.pages ?? []), { id: 'aloft', icon: 'aloft', label: 'Picture in picture', pressed: aloft, onclick: () => (aloft = !aloft) }] } : own; }
    if (of === 'new') return wholeLine({ ...does, name: 'Saltglass', one: 'minute', at: 0, length: 114, play: 'Play' });
    if (of === 'show') return ends(showLine({ ...does, all: episodes, at: 7.4, look, label: 'Resume', onlook: to }));
    if (of === 'collection') return ends(setLine({ ...does, all: set, at: 2.4, look, label: 'Resume', onlook: to }));
    if (of === 'book') return wholeLine({ ...does, name: 'The Amber Route', one: 'page', at: 184, length: 412, play: 'Read on' });
    if (of === 'series') return runLine({ id: of, name: 'The Amber Route', kind: 'book', issues, look, onlook: to });
    if (of === 'game') return wholeLine({ id: of, name: 'Low Sun', one: 'hour', at: 14, length: 40 });
    const { length, chapters, here, what, step } = world, go = (at: number) => { look = Math.min(length, Math.max(0, at)); };
    return { play: 'Resume', onplay: () => {}, onseek: go, onlook: (at) => { if (at !== undefined) go(at); }, onback: () => go((look ?? here) - step), onskip: () => go((look ?? here) + step), pages: [wayBack(look !== undefined, () => (look = undefined)), { id: 'orders', icon: 'sliders', label: 'Lines and order', menu: words }],
      playing: { kind: 'page', one: 'title', id: of, title: 'The Harbour World', at: here, length, look, chapters, what } };
  });
  const say = (text: string) => { lines = [...lines, { id: `mine ${++number}`, text }]; };
  onMount(() => {
    const press = (find: () => HTMLElement | null | undefined, left = 40) => { const one = find(); if (one) one.click(); else if (left) setTimeout(() => press(find, left - 1), 50); };
    if (where === 'full' && as && !as.endsWith('small')) press(() => document.querySelector<HTMLElement>('.chat button.under'));
    // Over what plays the controls leave after a while. Here they stay, as they are what this is about.
    if (where === 'full' && !reading) setInterval(() => hands.wake?.(), 500);
    if (as === 'floats') setTimeout(() => { const at = document.querySelector<HTMLElement>('.player [data-arrows]') ?? document.querySelector<HTMLElement>('.player .glass button'); at?.focus(); at?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); }, 900);
    if (screen.phone && where === 'mini' && as !== 'closed') setTimeout(() => (open = true), 400);
  });
</script>

{#snippet words()}{#each ['Off', 'English', 'Dutch'] as one (one)}<Cell label={one} pressed={one === chosen} one onclick={() => (chosen = one)} />{/each}{/snippet}
{#snippet list()}<Cells material="fill">{#each ['The road out', 'Dust', 'A borrowed map'] as one (one)}<Cell label={one} onclick={() => {}} />{/each}</Cells>{/snippet}

{#snippet content()}
  {#if where === 'mini'}<Page>{#each [titles, titles.toReversed()] as row, i (i)}<Section title={i ? 'New to you' : 'Carry on'}>{#each row as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>{/each}</Page>
  {:else}<div class="behind" class:reading><img src={artOf[of] ?? now?.art} alt="" /></div>{/if}
{/snippet}
{#snippet stage()}{#if now && where === 'full' && !reading}<FullPlayer playing={now} open {hands} {host} record={song ? album : heard ? { name: now.title, art: now.art, on: 1, tracks: (runs.chapters ?? []).map(({ title }) => ({ name: title, length: 7600 })) } : undefined} bind:controls {volume} {muted} onclose={() => {}} onplay={flip} onstop={() => {}} onseek={seek} />{/if}{/snippet}
{#snippet pill()}<Player playing={(where === 'mini' || as === 'playing') && !stopped ? (now ?? plays.film) : undefined} {host} bind:open bind:pinned bind:over onplay={flip} onskip={song || of === 'audiobook' ? toPart(1) : undefined} onstop={() => (stopped = true)} onseek={seek} onfull={() => {}} onaloft={() => (aloft = !aloft)} {aloft}>
  <Pill label="Your hub" you={{ name: morgan.name, art: morgan.face }} onclick={() => (stopped = false)} />
</Player>{/snippet}
{#snippet player()}{#if line}<Chat {lines} player={{ ...line, hands, onstop: () => {} }} alone={!party} you={{ name: morgan.name, art: morgan.face }} at="left" shown={where === 'page' || reading || controls} onsend={say} onreact={say} ongone={() => {}} />{/if}{/snippet}
<Frame {content} {stage} {pill} {player} />

<style>
  .behind, .behind img { position: fixed; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .behind.reading img { object-fit: contain; }
</style>
