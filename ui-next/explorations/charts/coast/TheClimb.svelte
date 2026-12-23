<script lang="ts">
  import Card from './Card.svelte'; import Climb from '../kit/Climb.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes, count } from '../kit/scale'; import { wide } from '../../shared/data'; import { seeded, today } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub(), day = 864e5, now = Math.round(+today / day) * day;
  let what = $state('game'), goal = $state(0), pulling = $state(false);
  const game = $derived(what === 'game'), big = $derived(amount === 'loads' ? 12 : 1);
  const goals = $derived(game ? [{ v: 34 * 60 * big, name: `Main story, ${34 * big}h` }, { v: 52 * 60 * big, name: `With extras, ${52 * big}h` }, { v: 88 * 60 * big, name: `Everything, ${88 * big}h` }] : [{ v: 412 * big, name: `The end, page ${count(412 * big)}` }]);
  const steps = $derived.by(() => { const r = seeded(game ? 3 : 8), n = amount === 'little' || amount === 'none' ? 2 : game ? 27 : 19, out = [{ t: now - (n + 1) * day, v: 0 }]; let v = 0; for (let i = n; i >= 0; i--) { const on = r() < (game ? .56 : .7); v += on ? Math.round((game ? 24 + r() * 92 : 9 + r() * 28) * big) : 0; if (amount === 'little') v = i ? 0 : game ? 35 : 12; if (amount === 'none') v = 0; out.push({ t: now - i * day, v }); } return out; });
  const last = $derived(steps.at(-1)!.v), from = $derived(steps[0].t), pace = $derived(last / Math.max(1, (now - from) / day));
  const early = $derived(steps.length < 6), natural = $derived(early || !pace ? 30 : Math.min(400, Math.max(1, Math.ceil((goals[goal].v - last) / pace)))), until = $derived(now + Math.max((now - from) * .75, natural * 1.35 * day) + 3 * day);
  // svelte-ignore state_referenced_locally
  let finish = $state(now + natural * day), mine = $state(false);
  $effect(() => { if (pulling) mine = true; }); $effect(() => { const f = now + natural * day; what; goal; mine = false; finish = Math.min(f, until - day); });
  const each = $derived((goals[goal].v - last) / Math.max(1, (finish - now) / day)), say = (v: number) => game ? minutes(v) : `${count(Math.ceil(v))} ${Math.ceil(v) === 1 ? 'page' : 'pages'}`;
  const date = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), at = $derived(scrub.at), gained = $derived(at ? steps[at].v - steps[at - 1].v : 0);
</script>
<Card title={game ? 'Emberline' : 'Paper Astronomers'} value={at !== null ? say(steps[at].v) : mine ? say(each) : say(last)} note={at !== null ? gained ? `${say(gained)} more that day` : 'a day off' : mine ? `a day to finish on ${date(finish)}` : early ? 'in, too early to guess a finish' : `in, on course to finish ${date(finish)}`} empty={amount === 'none' ? game ? 'Log a session to start the climb' : 'Read a page to start the climb' : undefined} ranges={[{ value: 'game', label: 'Game' }, { value: 'book', label: 'Book' }]} bind:range={what} onrange={() => { goal = 0; scrub.clear(); }} table={{ head: ['Day', 'That day', 'So far'], rows: steps.slice(1).map((s, i) => [date(s.t), say(s.v - steps[i].v), say(s.v)]) }}>
  {#key what}<Climb {steps} {goals} bind:goal bind:finish bind:pulling {from} {until} {now} art={wide(game ? 'emberline' : 'paper-astronomers')} {scrub} dateLabel={date} label={game ? 'Hours played' : 'Pages read'} />{/key}
</Card>
