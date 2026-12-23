<script lang="ts">
  import Card from './Card.svelte'; import Badge, { type Shape } from '../kit/Badge.svelte'; import { tall } from '../../shared/data'; import { useMoves } from '../../../system/feel'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const moves = useMoves(); let show = $state('all');
  type Award = { id: string; name: string; art: string; shape: Shape; how: string; got?: string; back?: [string, string]; count?: number; have?: number; need?: number; steam?: boolean };
  const every: Award[] = [
    { id: 'screen', name: 'Page to screen', art: 'paper-astronomers', shape: 'hex', how: 'Read the book, then watched the film', got: '14 Mar 2026', back: ['14 March 2026', 'Paper Astronomers'] },
    { id: 'friend', name: 'Old friend', art: 'saltglass', shape: 'soft', how: 'Went back to something you love', got: 'last in May', count: 3, back: ['Three times', 'last on 9 May 2026'] },
    { id: 'end', name: 'To the very end', art: 'kestrel-station', shape: 'round', how: 'Finished every season of a show', got: 'before you joined', back: ['Before Coast', 'date not known'] },
    { id: 'second', name: 'Second chance', art: 'understory', shape: 'soft', how: 'Tried it again and changed your rating', got: '2 Aug 2026', back: ['2 August 2026', 'from 2 stars to 4'] },
    { id: 'ash', name: 'Ashwalker', art: 'emberline', shape: 'round', how: 'Crossed the caldera, 4% of players have', got: '3 Nov 2024', back: ['3 November 2024', 'from Steam'], steam: true },
    { id: 'side', name: 'Side A, side B', art: 'hollow-tide', shape: 'round', how: 'Played an album with no skips', got: 'last in December', count: 12, back: ['Twelve times', 'last on 18 Dec 2026'] },
    { id: 'slow', name: 'No rush', art: 'low-sun', shape: 'soft', how: 'Finished something you began over a year ago', got: '30 Jun 2026', back: ['30 June 2026', 'after 14 months'] },
    { id: 'world', name: 'Twelve countries', art: 'amber-route', shape: 'scallop', how: 'Films from twelve countries', have: 9, need: 12 },
    { id: 'all', name: 'All six', art: 'glasshouse-nine', shape: 'hex', how: 'Finish one of everything in a month', have: 5, need: 6 },
    { id: 'sofa', name: 'Good company', art: 'night-ferry', shape: 'scallop', how: 'Watch ten things with friends', have: 6, need: 10 },
    { id: 'cold', name: 'Cold hands', art: 'winterkeep', shape: 'round', how: 'Survive 30 nights', have: 11, need: 30, steam: true },
    { id: 'roots', name: 'Where it began', art: 'parallax-motel', shape: 'hex', how: 'See the first work of five directors', have: 1, need: 5 }
  ];
  const awards = $derived(amount === 'none' ? every.map(a => ({ ...a, got: undefined, back: undefined, count: 1, have: 0, need: a.need ?? 1 })) : amount === 'little' ? every.map((a, i) => i ? { ...a, got: undefined, back: undefined, count: 1, have: 0, need: a.need ?? 1 } : a) : amount === 'loads' ? [...every, ...every, ...every, ...every].map((a, i) => ({ ...a, id: a.id + i, count: a.count ? a.count * 86 : a.count })) : every);
  const shown = $derived(awards.filter(a => show === 'all' || (show === 'close' ? !a.got : a.steam))), earned = $derived(awards.filter(a => a.got).length);
  let pick = $state<string | null>(null); const on = $derived(shown.find(a => a.id === pick)), big = $derived(on ?? shown.find(a => a.got) ?? shown[0]);
  const part = (a: Award) => a.got ? 1 : (a.have ?? 0) / (a.need ?? 1), stand = (a: Award) => a.got ? a.got : `${a.have} of ${a.need}`;
</script>
<Card plain title="Awards" value={on ? on.name : `${earned} earned`} note={on ? on.how : earned ? `${awards.filter(a => !a.got && part(a) >= .5).length} more are close` : 'Your first one is waiting'} ranges={[{ value: 'all', label: 'All' }, { value: 'close', label: 'To earn' }, { value: 'steam', label: 'Steam' }]} bind:range={show} onrange={() => pick = null} table={{ head: ['Award', 'For', 'When'], rows: awards.map(a => [a.name, a.how, stand(a)]) }}>
  <div class="room">
    {#if big}{#key big.id}<div class="stand" in:moves.pop><div class="obj"><Badge art={tall(big.art)} shape={big.shape} progress={part(big)} count={big.count} held turn={!!on && !!big.got} label={`${big.name}, ${stand(big)}. Press to turn over`}>{#snippet back()}{#if big.back}<span>{big.back[0]}</span><small>{big.back[1]}</small>{:else}<span>{stand(big)}</span><small>so far</small>{/if}{/snippet}</Badge></div><i></i></div>{/key}{/if}
    <div class="wall" role="group" aria-label="All awards">{#each shown as a, i (a.id)}<button type="button" class:on={big?.id === a.id && !!on} aria-pressed={on?.id === a.id} onclick={() => pick = pick === a.id ? null : a.id} in:moves.arrive|global={{ i: Math.min(i, 14) }}><Badge art={tall(a.art)} shape={a.shape} progress={part(a)} count={a.count} label={`${a.name}, ${stand(a)}`} /><span>{a.got ? a.name : `${a.have} of ${a.need}`}</span></button>{/each}</div>
  </div>
</Card>
<style>
  .room { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 28px; align-items: center; } .stand { display: grid; place-items: center; padding: 18px 0 10px; } .obj { width: 214px; } .stand > i { width: 150px; height: 16px; margin-top: 22px; border-radius: 50%; background: radial-gradient(closest-side, rgb(0 0 0 / .75), transparent); } small { font: 600 12px/16px var(--chart-family); color: inherit; opacity: .8; }
  .wall { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; max-height: 372px; overflow: auto; scrollbar-width: none; padding: 4px; } button { display: grid; justify-items: center; gap: 8px; min-width: 0; padding: 12px 6px 10px; border: 0; border-radius: 18px; background: none; color: var(--chart-quiet); font: 650 12px/16px var(--chart-family); cursor: pointer; transition: background .16s, color .16s; } button > :global(.award) { width: 64px; transition: scale var(--move); } button:hover > :global(.award) { scale: 1.07; } button:active > :global(.award) { scale: .96; } button:hover, .on { color: #fff; } .on { background: rgb(255 255 255 / .1); } button > span:last-child { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } button:focus-visible { outline: 2px solid var(--chart-mark); }
  @container (max-width: 560px) { .room { grid-template-columns: 1fr; gap: 8px; } .obj { width: 176px; } .wall { grid-template-columns: repeat(3, minmax(0, 1fr)); max-height: none; } }
</style>
