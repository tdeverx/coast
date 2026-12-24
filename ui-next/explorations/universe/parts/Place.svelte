<!-- Where a title sits: which universe, which part, when it is set, how much it matters, what it touches, and what is either side of it. -->
<script lang="ts">
  import Plate from '../../../system/Plate.svelte'; import Icon, { type IconName } from '../../../components/internal/Icon.svelte'; import Cover from './Cover.svelte'; import { useVerse, weightWord, type Title, type Universe } from '../verse.svelte';
  let { t, u }: { t: Title; u: Universe } = $props(); const v = useVerse();
  const own = $derived(v.strandOf(t)), order = $derived([...u.titles].sort((a, b) => a.story - b.story)), line = $derived(order.filter(x => x.strand === t.strand || x.touches.includes(t.strand))), at = $derived(line.indexOf(t));
  const pick = (id: string, off = false) => { if (v.calm) { v.path = v.core.length === 1 && v.core[0].id === id ? v.base : `s:${id}`; v.open = null; if (v.app.deep) v.app.back(); } else v.strand = off && v.strand === id ? null : id; };
  // Everything that joins here, whichever side wrote the crossing down.
  const joins = $derived(t.touches.map(id => u.strands.find(s => s.id === id)!)), part = $derived(v.partOf(t));
  const rows = $derived([...(part !== own.name ? [['calendar', u.partWord.replace(/s$/, ''), part]] : []), ['clock', 'Set in', t.set], ['list', 'In story order', `${order.indexOf(t) + 1} of ${order.length}`], ['star', 'For the story', weightWord[t.weight]]] as [IconName, string, string][]);
</script>
<Plate><div class="rows">
  <button type="button" onclick={() => pick(own.id, true)}>{#if v.calm}<Icon name="layers" />{:else}<i style:background={own.hue}></i>{/if}<span>Universe</span><b>{own.name}</b></button>
  {#each rows as [icon, k, val] (k)}<div><Icon name={icon} /><span>{k}</span><b class="nums">{val}</b></div>{/each}
</div></Plate>
{#if joins.length}<section><h3>Crosses into</h3><Plate><div class="rows">{#each joins as s (s.id)}<button type="button" onclick={() => pick(s.id)}>{#if v.calm}<Icon name="layers" />{:else}<i style:background={s.hue}></i>{/if}<span class="full">{s.name}</span><Icon name="right" /></button>{/each}</div></Plate></section>{/if}
<section class="near">{#each [['Before this', line[at - 1]], ['After this', line[at + 1]]] as [label, x]}{#if x}<div><h3>{label}</h3><Cover foot={!v.calm} t={x as Title} width="100%" /></div>{/if}{/each}</section>
<style>
  .rows { padding: 3px; } .rows > * { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 40px; padding: 0 12px; box-sizing: border-box; border: 0; background: none; font: var(--title); text-align: start; border-radius: 15px; } button { cursor: pointer; pointer-events: auto; } @media (hover: hover) { button:hover { background: rgb(255 255 255 / .09); } } .rows :global(svg) { width: 16px; height: 16px; flex: none; opacity: .75; } .rows i { width: 10px; height: 10px; margin: 0 3px; border-radius: 50%; flex: none; } .rows span { color: var(--quiet-ink); } .full { flex: 1; color: #fff !important; } .rows b { margin-left: auto; font: inherit; text-align: end; }
  section { display: grid; gap: 8px; } h3 { font: var(--heading); } .near { grid-template-columns: 1fr 1fr; gap: 12px; } .near div { display: grid; gap: 8px; align-content: start; }
</style>
