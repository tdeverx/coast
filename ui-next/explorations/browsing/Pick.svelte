<!-- Pick for me. Coast suggests one thing; swipe for the next. Full: the picture is the page. Beside: it is a poster you flick, and the words keep their place. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte'; import { untrack } from 'svelte';
  import Feed from '../../system/Feed.svelte'; import Glow from '../../system/Glow.svelte'; import Face from '../../system/Face.svelte'; import Words from '../../system/hero/Words.svelte'; import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import Icon from '../../components/internal/Icon.svelte';
  import { useMoves } from '../../system/feel'; import { people, tall, titles } from '../shared/data'; import { useCoast } from '../demo/coast.svelte'; import { large } from '../demo/heroes'; import { picks, type Pick } from './data'; import { useBrowse } from './browse.svelte';
  let { phone }: { phone: boolean } = $props(); const coast = useCoast(), browse = useBrowse(), moves = useMoves(), beside = $derived(browse.way === 'beside');
  type Item = Pick & { key: string; label: string }; let round = 0, of = $state('all'), feed = $state<{ go: (i: number) => void }>(), depth = $state(0);
  const deal = (): Item[] => { const n = round++, all = picks.filter(p => (of === 'all' || p.medium === of) && !browse.no.includes(p.id)), start = n ? 0 : Math.max(0, all.findIndex(p => p.id === browse.first)), l = all.length ? all : picks; return [...l.slice(start), ...l.slice(0, start)].map(p => ({ ...p, key: `${of}-${n}-${p.id}`, label: titles[p.id].name })); };
  let items = $state.raw<Item[]>(untrack(deal)), at = $state(0); const now = $derived(items[Math.min(at, items.length - 1)]);
  // It never runs out. What you turned down doesn't come round again.
  $effect(() => { if (at > items.length - 3) untrack(() => items = [...items, ...deal()]); });
  $effect(() => { browse.first = now.id; });
  const hero = (p: Pick) => ({ id: p.id, title: titles[p.id].name, facts: p.facts, story: p.story, line: { state: 'none' as const }, actions: [] });
  const flip = (l: string[], id: string) => l.includes(id) ? l.filter(x => x !== id) : [...l, id];
  function play(p: Pick) { if (p.id === 'hollow-tide') coast.play(p.id); else browse.start(p.id, titles[p.id].name); }
  function pass(p: Pick) { const was = browse.no.includes(p.id); browse.no = flip(browse.no, p.id); if (!was) feed?.go(at + 1); }
  const open = (p: Pick) => coast.app.go({ kind: 'title', id: p.id }, undefined, 'carry');
  function choose(v: string) { of = v; browse.first = ''; round = 0; items = deal(); at = 0; }
</script>
{#snippet say(p: Item)}<div class="say"><p class="why" in:moves.arrive|global>{#if p.who}<Face person={people[p.who]} size={28} dot={false} />{:else if p.icon}<Icon name={p.icon} />{/if}{p.why}</p>
  <Words hero={hero(p)} sizes={phone ? [40, 34, 28] : beside && innerWidth < 1280 ? [34, 28] : [58, 34]} story={!phone || !beside} />
  <div class="do" in:moves.arrive|global={{ i: 4 }}><Button actionSize="regular" contentSpec={{ text: p.id === 'hollow-tide' && coast.music?.id === p.id && coast.music.playing ? 'Pause' : p.go, icon: p.go === 'Read' ? 'library' : p.id === 'hollow-tide' && coast.music?.id === p.id && coast.music.playing ? 'pause' : 'play' }} onclick={() => play(p)} />
    <Button actionSize="regular" finish="clear" iconShape="circle" activeMode="action" active={browse.later.includes(p.id)} activeIcon="check" activeLabel="On your list" contentSpec={{ icon: 'bookmark', label: 'Later' }} onclick={() => browse.later = flip(browse.later, p.id)} />
    <Button actionSize="regular" finish="clear" iconShape="circle" activeMode="action" active={browse.no.includes(p.id)} activeIcon="replay" activeLabel="Bring it back" contentSpec={{ icon: 'close', label: 'Not for me' }} onclick={() => pass(p)} />
    <Button actionSize="regular" finish="clear" iconShape="circle" contentSpec={{ icon: 'info', label: 'Details' }} onclick={() => open(p)} /></div></div>{/snippet}
<div class="pick" class:beside class:phone style:--tint={titles[now.id].glow}>
  <h1 class="unseen">Pick for me</h1>
  {#if beside}<Glow src={tall(now.id)} />{/if}
  {#key `${of}${beside}`}<div class="in" in:moves.pop={{ from: 1.03 }}><Feed bind:this={feed} {items} bind:at bind:depth label="Suggestions" framed={beside} hint onpress={open}>
    {#snippet picture(p, i)}<img data-hero={i === at ? '' : undefined} class:drift={i === at} class:no={browse.no.includes(p.id)} src={phone || beside ? tall(p.id) : large(p.id)} alt="" draggable="false" style:object-position={phone || beside ? undefined : p.focus} />{/snippet}
    {#snippet veil()}{#if !beside}<div class="veil"><ProgressiveBlur edge={phone ? 'bottom' : 'left'} size={phone ? '58%' : 'min(100%, calc(56% + var(--shift, 0px)))'} radius={18} steps={4} /></div><div class="shade"></div>{/if}{/snippet}
    {#snippet words(p, _i, d)}{#if !beside}<div class="over" style:opacity={Math.max(0, 1 - Math.abs(d) * 1.8)}>{@render say(p)}</div>{/if}{/snippet}
  </Feed></div>{/key}
  {#if beside}{#key now.key}<div class="still">{@render say(now)}</div>{/key}{/if}
  <div class="kinds"><SegmentedControl label="What are you in the mood for" value={of} onchange={choose} options={[{ value: 'all', label: phone ? 'All' : 'Anything' }, { value: 'watch', label: 'Watch' }, { value: 'listen', label: 'Listen' }, { value: 'read', label: 'Read' }, { value: 'play', label: 'Play' }]} />{#if !phone}<span class="down"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrow', label: 'Next suggestion' }} onclick={() => feed?.go(at + 1)} /></span>{/if}</div>
</div>
<style>
  .pick { position: relative; height: 100dvh; overflow: hidden; background: #000; color: #fff; } .in, .veil, .shade { position: absolute; inset: 0; } .veil, .shade { pointer-events: none; }
  .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .shade { mix-blend-mode: multiply; transition: background var(--move); background: radial-gradient(calc(82% + var(--shift, 0px)) 125% at 10% 100%, var(--night), color-mix(in srgb, var(--night) 88%, white) 40%, white 100%), linear-gradient(#666, white 150px); background-blend-mode: multiply; }
  .phone .shade { background: linear-gradient(to top, var(--night), color-mix(in srgb, var(--night) 88%, white) 40%, white 78%), linear-gradient(#666, white 150px); background-blend-mode: multiply; }
  /* The picture is never quite still. */
  .drift { animation: drift 18s ease-in-out infinite alternate; } @keyframes drift { from { scale: 1; } to { scale: 1.07; } } img { transition: filter var(--move); } .no { filter: grayscale(1) brightness(.6); }
  .over { position: absolute; left: calc(var(--page) + var(--slide)); width: min(640px, var(--room)); bottom: 96px; } .say { display: grid; gap: 20px; justify-items: start; } .do { display: flex; gap: 8px; }
  .why { color: #fff; display: flex; align-items: center; gap: 8px; min-height: 28px; font: 650 14px/20px var(--font-sans); } .why > :global(svg) { width: 18px; height: 18px; }
  .kinds { position: absolute; right: calc(var(--page) + var(--right)); bottom: 96px; display: flex; gap: 8px; align-items: center; } .down :global(svg) { rotate: 90deg; }
  .beside { --h: min(66dvh, 640px); --w: calc(var(--h) * 2 / 3); --feed-gap: 24px; --feed-frame: calc(50% - var(--h) / 2 + 12px) calc(var(--page) + var(--right) + max(0px, (var(--room) * .46 - var(--w)) / 2)) auto auto; }
  .beside :global(.feed > .frame) { width: var(--w); height: var(--h); } .still { position: absolute; left: calc(var(--page) + var(--slide)); width: calc(var(--room) * .5); max-width: 640px; top: 0; bottom: 0; display: grid; align-content: center; pointer-events: none; } .still :global(button) { pointer-events: auto; } .beside .kinds { right: auto; left: calc(var(--page) + var(--slide)); }
  @media (min-width: 768px) and (max-width: 1279px) { .beside { --h: 50dvh; } .kinds { bottom: auto; top: 96px; right: auto; left: calc(var(--page) + var(--slide)); } }
  .phone .over { bottom: 104px; left: 16px; right: 16px; width: auto; } .phone .say { gap: 14px; } .phone .kinds { inset: 76px 16px auto; justify-content: center; }
  .phone.beside { --h: min(50dvh, 460px); --feed-frame: 136px auto auto calc(50% - var(--w) / 2); --feed-gap: 60dvh; } .phone .still { left: 16px; right: 16px; width: auto; top: auto; bottom: 88px; }
  @media (prefers-reduced-motion: reduce) { .drift { animation: none; } }
</style>
