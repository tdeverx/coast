<!-- The sidebar's first page. Header, then the party's cell, always. What is under them is the party's while you are in one. -->
<script lang="ts">
  import Head from '../demo/hub/Head.svelte'; import MusicCell from '../demo/hub/MusicCell.svelte'; import Waiting from '../demo/hub/Waiting.svelte'; import Yours from '../demo/hub/Yours.svelte';
  import Group from '../sidebar/parts/Group.svelte'; import PersonRow from '../sidebar/parts/PersonRow.svelte'; import NewsRow from '../sidebar/parts/NewsRow.svelte'; import MiniWeek from '../sidebar/parts/MiniWeek.svelte'; import Strip from '../sidebar/parts/Strip.svelte'; import Card from '../sidebar/parts/Card.svelte'; import Reactions from '../sidebar/parts/Reactions.svelte'; import Plate from '../shared/Plate.svelte'; import Face from '../../system/Face.svelte'; import Faces from '../../system/Faces.svelte'; import Icon from '../../components/internal/Icon.svelte'; import Button from '../../components/Button.svelte'; import { useMoves } from '../../system/feel'; import { titles } from '../shared/data';
  import Cell from './Cell.svelte'; import Circles from './Circles.svelte'; import { someone, useParty } from './party.svelte';
  let { bare }: { bare: boolean } = $props(); const party = useParty(), moves = useMoves();
</script>
<Head />
{#if party.on}<Cell {bare} />{/if}
{#if party.joined}<div class="part" in:moves.arrive={{ y: 24 }}>
  {#if party.way.everyone === 'inside'}<div class="circles" class:many={party.everyone.length > 9}><Circles /></div>
  {:else}<Plate label={`Everyone, ${party.everyone.length} here`} onclick={e => party.see(e)}><div class="line"><Faces list={party.everyone.map(someone)} size={36} max={5} /><span class="n">{party.everyone.length} here</span><Icon name="right" /></div></Plate>{/if}
  <Reactions id="ferry" />
  <Group title="Up next" i={1}><Strip><Card id="understory" shape="wide" line="Devi’s pick" /><Card id="parallax-motel" shape="wide" line="Joss’s pick" /><Card id="amber-route" shape="wide" line="Your pick" /></Strip></Group>
  {#if party.outside.length}<Group title="Ask someone in" i={2}><div class="stack">{#each party.outside as id (id)}{@const p = someone(id)}{@const sent = party.asked.includes(id)}<div out:moves.fold><Plate art={p.title} strength={.95} label={`${p.name}, ${titles[p.title!].name}`} onclick={e => party.open({ kind: 'friend', id }, e)}><div class="line person"><Face person={p} size={40} /><span class="two"><strong>{p.name}</strong><span>{titles[p.title!].name}</span></span><Button actionSize="badge" activeMode="action" active={sent} activeIcon="check" activeLabel="Asked" contentSpec={{ text: 'Invite', icon: 'plus' }} onclick={() => party.ask(id)} /></div></Plate></div>{/each}</div></Group>{/if}
</div>{:else}<div class="part" in:moves.arrive={{ y: 24 }}>
  {#if party.music}<MusicCell />{/if}<Waiting />
  <Group title="Friends" count={party.online.length} i={1}><div class="stack">{#each party.friends as person (person.id)}<PersonRow {person} ring={false} />{/each}</div></Group>
  <Group title="Activity" i={2}><div class="stack">{#each party.news.slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}</div></Group><Group title="Your week" i={3}><MiniWeek /></Group><Group title="Yours" i={4}><Yours /></Group></div>{/if}
<style>
  .part { display: grid; gap: var(--group-gap); min-width: 0; } .part > :global(*) { min-width: 0; } .stack { display: grid; gap: var(--hub-gap); } .line { display: flex; align-items: center; gap: 12px; height: 56px; padding-inline: 12px 16px; } .line.person { padding-inline: 8px 12px; } .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .45); } .n { margin-left: auto; font: var(--title); } .line > :global(svg) { width: 16px; height: 16px; opacity: .6; }
  .many.circles { height: 460px; } .circles { transition: height var(--move); height: 340px; margin: -8px calc(-1 * var(--hub-gutter)); }
</style>
