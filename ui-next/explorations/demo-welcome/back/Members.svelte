<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import { people, titles } from '../../shared/data'; import { useStage } from '../stage.svelte'; const stage = useStage(), ids = ['morgan', 'mira', 'joss', 'devi', 'ana', 'oskar', 'wren', 'theo', 'rowan', 'pip'];
  const line = (id: string) => { const s = stage.live.find(x => x.who === id); return s ? titles[s.title].name : id === 'morgan' ? 'You run this server' : people[id].seen ? `Here ${people[id].seen}` : people[id].status === 'offline' ? 'Here yesterday' : 'Online'; };
</script>
<div class="members">{#each ids as id (id)}{@const s = stage.live.find(x => x.who === id)}<Plate art={s?.title} strength={.8}><div class="row"><Face person={people[id]} size={36} /><span class="two"><strong>{people[id].name}</strong><span>{line(id)}</span></span></div></Plate>{/each}</div>
<style>.members { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--hub-gap); } .row { display: flex; align-items: center; gap: 12px; height: 56px; padding-inline: 10px 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .5); }</style>
