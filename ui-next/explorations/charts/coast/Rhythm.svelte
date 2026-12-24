<script lang="ts">
  import Card from './Card.svelte'; import Rings from '../kit/Rings.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import { sum, year } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub();
  const weeks = $derived.by(() => { const past = year(amount).filter(d => !d.future), out: { from: Date; v: number }[] = []; for (let i = 0; i < past.length; i += 7) { const w = past.slice(i, i + 7), k = i / 7; const away = amount === 'normal' && [4, 11, 12, 21, 30, 31, 32, 43].includes(k); out.push({ from: w[0].date, v: away ? 0 : sum(w.map(d => sum(d.parts))) * (.35 + .65 * Math.abs(Math.sin(k * .7 + 1))) }); } return amount === 'little' ? out.slice(-2) : amount === 'loads' ? [...out, ...out, ...out].map((w, i) => ({ ...w, from: new Date(+past[0].date - (2 - Math.floor(i / out.length)) * 364 * 864e5 + (i % out.length) * 7 * 864e5) })) : out; });
  const active = $derived(weeks.filter(w => w.v).length), at = $derived(scrub.at), name = (i: number) => weeks[i].from.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), wide = $derived(weeks.reduce((b, w, i) => w.v > weeks[b].v ? i : b, 0));
  const note = (i: number) => weeks[i].v ? `the week of ${name(i)}` : `the week of ${name(i)}, a thin ring still counts`;
</script>
<Card plain title="Your rings" value={at !== null ? weeks[at].v ? minutes(weeks[at].v) : 'A rest' : `${weeks.length} rings`} note={at !== null ? note(at) : `one a week, widest the week of ${name(wide)}`} empty={amount === 'none' ? 'Your first ring starts this week' : undefined} table={{ head: ['Week of', 'Time'], rows: weeks.map((w, i) => [name(i), w.v ? minutes(w.v) : 'A rest']) }}>
  <Rings values={amount === 'none' ? [0] : weeks.map(w => w.v)} {name} {scrub} said={i => `${note(i)}, ${minutes(weeks[i].v)}`} label="Weeks, oldest in the middle" tint="#f2a566" />
  {#snippet foot()}{#if amount !== 'none'}<p>{active} of {weeks.length} weeks had something on. Weeks off grow a thin ring, and nothing resets.</p>{/if}{/snippet}
</Card>
<style>p { margin: 0; color: var(--chart-quiet); font: var(--chart-tick); text-align: center; }</style>
