<!-- Who is playing what, and what it costs. One strip made of their pictures, then a row for each. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Bar from '../../../system/Bar.svelte'; import Pipe from '../../../system/Pipe.svelte'; import { useMoves } from '../../../system/feel'; import { people, titles } from '../../shared/data'; import { useStage } from '../stage.svelte'; import Handle from './Handle.svelte'; import Undone from './Undone.svelte';
  let { rows = true }: { rows?: boolean } = $props(); const stage = useStage(), moves = useMoves(); const pick = (id: string) => stage.chosen = stage.chosen === id ? null : id;
</script>
<div class="streams"><div class="sum"><b class="nums" class:hot={stage.rate > 85}>{stage.rate}<small> Mb/s</small></b><span class="nums">{stage.room - stage.rate} free</span></div>
  <Pipe label="Bandwidth" parts={stage.pipe} most={stage.room} height={48} chosen={stage.chosen ?? undefined} onpick={rows ? pick : undefined} />
  {#if stage.stopped}<Undone />{/if}
  {#if rows}{#each stage.live as s (s.who)}<div animate:flip={moves.flip} in:moves.pop out:moves.fold><Plate art={s.title} label={`${people[s.who].name}, ${titles[s.title].name}`} current={stage.chosen === s.who} onclick={() => pick(s.who)}><div class="row"><Face person={people[s.who]} size={40} dot={false} /><span class="two"><strong>{people[s.who].name}</strong><span>{titles[s.title].name}, {s.line}</span></span><b class="nums" class:hot={s.mode === 'Converting'}>{s.rate} Mb/s</b></div><div class="under"><Bar value={s.progress} /></div>
      {#if stage.chosen === s.who}<div class="more" transition:moves.fold={{ gap: 0 }}><Handle stream={s} /></div>{/if}</Plate></div>{:else}{#if !stage.stopped}<Plate><div class="row"><span class="two"><strong>Nobody’s watching</strong><span>A good time to restart</span></span></div></Plate>{/if}{/each}{/if}</div>
<style>
  .streams { display: grid; gap: var(--hub-gap); min-width: 0; } .sum { display: flex; align-items: baseline; justify-content: space-between; padding-inline: 4px; } .sum b { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; } small { margin-left: 5px; font: var(--title); color: var(--quiet-ink); } .sum span { font: var(--title); color: var(--quiet-ink); }
  .row { display: flex; align-items: center; gap: 12px; height: 60px; padding-inline: 10px 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); } .row b { font: 750 12px/16px var(--font-sans); text-shadow: 0 1px 6px rgb(0 0 0 / .8); } .hot { color: var(--rating); } .under { padding: 0 12px 10px; } .more { padding: 0 10px 10px; }
</style>
