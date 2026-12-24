<script lang="ts">
  import Card from './Card.svelte'; import Gauge from '../kit/Gauge.svelte'; import Odometer from '../kit/Odometer.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub(); let what = $state('show');
  const show = $derived(what === 'show'), start = 20 * 60 + 24, bed = 23 * 60 + 30, wake = 31 * 60;
  const parts = $derived(amount === 'none' ? [] : amount === 'little' ? [47] : amount === 'loads' ? Array.from({ length: 22 }, (_, i) => 21 + i % 4) : show ? [47, 49, 46, 48, 50] : [38, 24, 41, 33, 29, 36, 22]);
  const ends = $derived(parts.reduce((a, p) => [...a, a.at(-1)! + p], [start])), fits = $derived(Math.max(0, ends.findLastIndex(e => e <= bed)));
  const n = $derived(Math.min(scrub.at ?? fits, parts.length)), end = $derived(ends[n]), total = $derived(amount === 'loads' ? 172 : amount === 'little' ? 6 : show ? 28 : 19), left = $derived(parts.length - n);
  const to = $derived(Math.max(26 * 60, Math.ceil(ends.at(-1)! / 60) * 60)), step = $derived(to - 1200 > 480 ? 120 : 60);
  const clock = (m: number) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const word = $derived(show ? 'episode' : 'chapter'), many = (x: number) => `${x} ${word}${x === 1 ? '' : 's'}`, gap = $derived(bed - end), sleep = $derived((wake - Math.max(end, bed)) / 60);
  const lifetime = $derived((amount === 'loads' ? 2417 : show ? 187.4 : 41.2) + (end - start) / 60);
</script>
<Card plain title={show ? 'Tonight, Kestrel Station' : 'Tonight, Paper Astronomers'} value={clock(end)} note={n ? `after ${many(n)}, ${gap === 0 ? 'right at bedtime' : gap > 0 ? `${minutes(gap)} before bed` : `${minutes(-gap)} past bed`}` : `now, with ${many(parts.length)} to go`} empty={amount === 'none' ? 'Nothing queued up for tonight' : undefined} ranges={[{ value: 'show', label: 'Show' }, { value: 'book', label: 'Book' }]} bind:range={what} onrange={() => scrub.clear()} table={{ head: ['If you stop after', 'You finish at', 'Asleep for'], rows: ends.map((e, i) => [i ? many(i) : 'Nothing', clock(e), minutes(wake - Math.max(e, bed))]) }}>
  <div class="dash">
    <div class="side fuel"><Gauge value={left} from={0} to={total} sweep={62} minor={total / 8} labels={[{ v: 0, text: 'E' }, { v: total, text: 'F' }]} label="Left in the tank" said={`${many(left)} left`} wait={90}><b>{left}</b><small>{word}s left</small></Gauge></div>
    <div class="main"><Gauge value={end} from={1200} {to} red={[bed, to]} minor={15} labels={Array.from({ length: Math.floor((to - 1200) / step) + 1 }, (_, i) => ({ v: 1200 + i * step, text: String((20 + i * step / 60) % 12 || 12) }))} notches={ends} {scrub} label="When you finish" said={`${clock(end)}, ${many(n)}`}><Odometer value={lifetime} label={`${lifetime.toFixed(1)} hours in all`} /><small>hours in all</small></Gauge>
      <span class="lamp" class:on={gap < 0}><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M20.5 14.6A8.8 8.8 0 0 1 9.4 3.5a8.8 8.800 0 1 0 11.1 11.1z" /></svg><span class="hush">{gap < 0 ? 'Past bedtime' : ''}</span></span></div>
    <div class="side sleep"><Gauge value={sleep} from={0} to={10} sweep={100} minor={1} red={[0, 6]} labels={[0, 5, 10].map(v => ({ v, text: String(v) }))} label="Sleep" said={minutes(sleep * 60)} wait={160}><b>{minutes(sleep * 60)}</b><small>asleep</small></Gauge></div>
  </div>
</Card>
<style>
  .dash { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.72fr) minmax(0, 1fr); align-items: center; gap: 22px; padding: 10px 8px 16px; } .main { position: relative; } b { font: 800 18px/22px var(--chart-family); letter-spacing: -.02em; } small { font: 600 12px/16px var(--chart-family); color: var(--chart-quiet); } .dash :global(.centre) { gap: 4px; } .side :global(.centre) { inset: 64% 8% 4%; gap: 0; }
  .lamp { position: absolute; left: 50%; top: 31%; translate: -50% -50%; color: rgb(255 255 255 / .16); transition: color .16s, filter .16s; pointer-events: none; } .lamp.on { color: #ffc14d; filter: drop-shadow(0 0 7px #ffab1f); } .hush { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @container (max-width: 560px) { .dash { grid-template-columns: 1fr 1fr; gap: 18px; } .main { grid-column: 1 / -1; order: -1; max-width: 300px; width: 100%; margin-inline: auto; } .side { max-width: 150px; width: 100%; margin-inline: auto; } }
</style>
