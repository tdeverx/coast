<script lang="ts">
  import Card from './Card.svelte'; import Spines, { type Spine } from '../kit/Spines.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import { wide } from '../../shared/data'; import { seeded } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props();
  let what = $state('show'), scored = $state('done'); const scrub = new Scrub();
  const words = ['Dead Reckoning', 'The Low Orbit', 'Quiet Hours', 'A Borrowed Sun', 'Drift', 'What the Crew Kept', 'Perigee', 'Salt and Static', 'The Long Dark', 'Tether', 'Small Weather', 'Return Leg'];
  const run = $derived.by(() => {
    const r = seeded(5), show = what === 'show', sizes = amount === 'loads' ? (show ? [26, 26, 24, 26, 24, 24, 22] : [120]) : show ? [8, 10, 10] : [36], seen = amount === 'none' ? 0 : amount === 'little' ? 1 : amount === 'loads' ? 131 : show ? 23 : 21;
    let n = 0; const items: Spine[] = [];
    sizes.forEach((c, g) => { for (let e = 1; e <= c; e++, n++) { const w = 3.1 + 1.1 * Math.sin(n / 3.1) + .5 * (e === c ? 2 : 0) + r() * .7, done = n < seen && (show || !(n === 11 || n === 12)); items.push({ id: `${what}${n}`, group: g, name: show ? `S${g + 1} E${e}` : `#${n + 1}`, done, here: show ? g < 2 || e < 9 : n < 30 && n !== 11, score: done && (n % 9 !== 7) ? Math.min(5, Math.round(w * 2) / 2) : undefined, others: Math.min(4.8, 3.5 + .6 * Math.sin(n / 4) + r() * .4) }); } });
    return { items, groups: show ? sizes.map((_, i) => sizes.length > 4 ? `S${i + 1}` : `Season ${i + 1}`) : ['Issues'] };
  });
  const each = $derived(what === 'show' ? 48 : 22), done = $derived(run.items.filter(i => i.done).length), left = $derived(run.items.length - done), it = $derived(scrub.at === null ? null : run.items[scrub.at]);
  const scores = $derived(run.items.filter(i => i.score)), mean = $derived(scores.length ? (scores.reduce((a, s) => a + s.score!, 0) / scores.length).toFixed(1) : '0');
  const value = $derived(it ? scored === 'done' ? `${scrub.at! + 1} of ${run.items.length}` : it.score ? `${it.score}` : 'Not rated' : scored === 'done' ? `${done} of ${run.items.length}` : mean);
  const note = $derived(it ? `${what === 'show' ? words[scrub.at! % 12] : `Issue ${scrub.at! + 1}`}, ${scored === 'done' ? it.done ? what === 'show' ? 'watched' : 'read' : it.here ? 'ready for you' : 'not in your library' : `everyone gave it ${it.others!.toFixed(1)}`}` : scored === 'done' ? left ? `${left} to go, about ${minutes(left * each)}` : 'All done' : `your average across ${scores.length} ${what === 'show' ? 'episodes' : 'issues'}`);
</script>
<Card title={what === 'show' ? 'Kestrel Station' : 'Glasshouse Nine'} {value} {note} ranges={[{ value: 'show', label: 'Show' }, { value: 'comic', label: 'Comic' }]} bind:range={what} onrange={() => scrub.clear()} table={{ head: ['', 'State', 'You', 'Everyone'], rows: run.items.map(i => [i.name, i.done ? 'Done' : i.here ? 'Ready' : 'Not in library', i.score ?? '', i.others!.toFixed(1)]) }}>
  {#key what}<Spines items={run.items} groups={run.groups} art={wide(what === 'show' ? 'kestrel-station' : 'glasshouse-nine')} scored={scored === 'score'} {scrub} label={what === 'show' ? 'Every episode' : 'Every issue'} />{/key}
  {#snippet foot()}<div class="foot"><SegmentedControl options={[{ value: 'done', label: 'Progress' }, { value: 'score', label: 'Ratings' }]} bind:value={scored} label="Show" />{#if scored === 'score'}<span><i class="line"></i>Everyone</span>{:else}<span><i class="art"></i>{what === 'show' ? 'Watched' : 'Read'}</span><span><i class="clear"></i>To go</span>{/if}</div>{/snippet}
</Card>
<script module lang="ts">import SegmentedControl from '../../../components/SegmentedControl.svelte';</script>
<style>.foot { display: flex; align-items: center; gap: 16px; color: var(--chart-quiet); } .foot > span { display: flex; align-items: center; gap: 6px; } i { width: 10px; height: 16px; border-radius: 4px; } .clear { background: rgb(255 255 255 / .07); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .3); } .art { background: linear-gradient(#7cc4ea, #24567e); } .line { width: 16px; height: 3px; background: #fff; border-radius: 9px; }</style>
