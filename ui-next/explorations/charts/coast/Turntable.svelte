<script lang="ts">
  import Card from './Card.svelte'; import Record from '../kit/Record.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { count } from '../kit/scale'; import { tall, titles } from '../../shared/data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub();
  const album = [['Hollow Tide', 252, 61, 0], ['Low Water', 208, 44, .05], ['Salt in the Wires', 231, 118, 0], ['Interval', 74, 9, .62], ['Ferry Lights', 287, 87, .02], ['Your Coat', 196, 36, .1], ['The Long Way Down', 344, 23, .41], ['Undertow', 219, 96, 0], ['Glass Harbour', 263, 52, .08], ['Morning, Finally', 311, 29, .12]] as const;
  const tracks = $derived((amount === 'loads' ? Array.from({ length: 24 }, (_, i) => album[i % 10]) : album).map(([name, length, v, skips], i) => ({ name, length, skips: amount === 'normal' || amount === 'loads' ? skips : 0, value: amount === 'none' ? 0 : amount === 'little' ? +(i < 3) : amount === 'loads' ? v * 90 + i * 7 : v })));
  const total = $derived(tracks.reduce((a, t) => a + t.value, 0)), best = $derived(tracks.reduce((a, t) => t.value > a.value ? t : a)), at = $derived(scrub.at), plays = (v: number) => `${count(v)} ${v === 1 ? 'play' : 'plays'}`;
  const skip = (s: number) => s > .25 ? `, skipped ${Math.round(s * 10)} times in 10` : '', time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>
<Card plain title="Hollow Tide, Ines Vale" value={plays(at === null ? total : tracks[at].value)} note={at === null ? amount === 'little' ? 'so far, one time through side A' : `most of them ${best.name}` : `${tracks[at].name}${skip(tracks[at].skips)}`} empty={amount === 'none' ? 'Put it on and the grooves light up' : undefined} table={{ head: ['Track', 'Length', 'Plays', 'Skipped'], rows: tracks.map((t, i) => [`${i + 1}. ${t.name}`, time(t.length), count(t.value), `${Math.round(t.skips * 100)}%`]) }}>
  <div class="deck"><img class="sleeve" src={tall('hollow-tide')} alt="" /><div class="disc"><Record {tracks} art={tall('hollow-tide')} tint={titles['hollow-tide'].glow} {scrub} said={i => `${tracks[i].name}, ${plays(tracks[i].value)}`} label="Tracks" /></div></div>
  {#snippet foot()}<p><i class="bright"></i>Brighter, played more</p>{#if tracks.some(t => t.skips > .25)}<p><i class="cut"></i>Scratched, often skipped</p>{/if}{/snippet}
</Card>
<style>
  .deck { position: relative; display: grid; grid-template-columns: 51% 51%; align-items: center; padding: 6px 48px 6px 0; } .sleeve { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 6px; box-shadow: var(--chart-art-edge), 0 18px 40px rgb(0 0 0 / .6); grid-area: 1 / 1; z-index: 1; } .disc { grid-area: 1 / 2; margin-inline-start: -14%; width: 100%; animation: out var(--move) .2s both; } @keyframes out { from { translate: -70% 0; } }
  p { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--chart-quiet); font: var(--chart-tick); } p i { width: 22px; height: 10px; border-radius: 3px; } .bright { background: linear-gradient(90deg, rgb(239 130 99 / .14), #ef8263); } .cut { background: linear-gradient(100deg, rgb(255 255 255 / .12) 46%, #fff 46% 56%, rgb(255 255 255 / .12) 56%); }
  .deck + :global(*) { display: flex; } :global(.foot):has(p) { display: flex; gap: 20px; flex-wrap: wrap; }
  @container (max-width: 560px) { .deck { display: block; padding: 8px 30px 8px 0; } .sleeve { display: none; } .disc { margin: 0; width: 100%; } }
  @media (prefers-reduced-motion: reduce) { .disc { animation: none; } }
</style>
