<!-- See more: the party as a page of the sidebar, the way Activity and Settings are. In the mini sidebar it is a page of the panel. -->
<script lang="ts">
  import Reactions from '../sidebar/parts/Reactions.svelte'; import Group from '../sidebar/parts/Group.svelte'; import Strip from '../sidebar/parts/Strip.svelte'; import Card from '../sidebar/parts/Card.svelte'; import Plate from '../shared/Plate.svelte'; import Face from '../../system/Face.svelte'; import Button from '../../components/Button.svelte'; import { useMoves } from '../../system/feel'; import { titles } from '../shared/data'; import Cell from './Cell.svelte'; import Circles from './Circles.svelte'; import { someone, useParty } from './party.svelte';
  const party = useParty(), moves = useMoves();
</script>
<div class="bar"><span data-back><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => party.side.back()} /></span><h1>Party</h1></div>
<div><div class="heads" class:many={party.everyone.length > 9}><Circles /></div><Cell bare={false} full /></div>
<Reactions id="ferry" />
  <Group title="Up next" i={1}><Strip><Card id="understory" shape="wide" line="Devi’s pick" /><Card id="parallax-motel" shape="wide" line="Joss’s pick" /><Card id="amber-route" shape="wide" line="Your pick" /></Strip></Group>
  {#if party.outside.length}<Group title="Ask someone in" i={2}><div class="stack">{#each party.outside as id (id)}{@const p = someone(id)}{@const sent = party.asked.includes(id)}<div out:moves.fold><Plate art={p.title} strength={.95} label={`${p.name}, ${titles[p.title!].name}`} onclick={e => party.open({ kind: 'friend', id }, e)}><div class="person"><Face person={p} size={40} /><span class="two"><strong>{p.name}</strong><span>{titles[p.title!].name}</span></span><Button actionSize="badge" activeMode="action" active={sent} activeIcon="check" activeLabel="Asked" contentSpec={{ text: 'Invite', icon: 'plus' }} onclick={() => party.ask(id)} /></div></Plate></div>{/each}</div></Group>{/if}
<style>
  .bar { position: sticky; top: 24px; z-index: 5; display: flex; align-items: center; gap: 12px; height: 40px; } h1 { font: var(--page-title); } .heads { height: 316px; margin: -8px calc(-1 * var(--hub-gutter)) 16px; } .many { height: 460px; }
  .stack { display: grid; gap: var(--hub-gap); } .person { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 8px 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .45); }
</style>
