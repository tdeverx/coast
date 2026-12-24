<!-- A party, asked or joined. The same cell in the same place either way: Join turns into Leave. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { party, titles } from '../../shared/data'; import { clock, useNav } from '../../sidebar/system/hub.svelte'; import { useCoast } from '../coast.svelte';
  const coast = useCoast(), nav = useNav(), moves = useMoves(), name = titles[party.title].name;
</script>
<div class="cell"><Plate art={party.title} fade="none" label={coast.joined ? `${name}, you are in` : `${name}, ${coast.invite?.text}`} onclick={e => nav.go({ kind: 'party' }, e)}><div class="in">
  <span class="at nums">{coast.joined ? party.at : coast.invite?.seconds ? clock(coast.invite.seconds) : 'Now'}</span>
  <div class="foot"><span class="two"><strong>{name}</strong><span>{coast.joined ? 'With Joss and Devi' : coast.invite?.text}</span></span>
    {#key coast.joined}<span in:moves.pop><Button actionSize="regular" contentSpec={{ text: coast.joined ? 'Leave' : 'Join', icon: coast.joined ? 'logout' : 'party' }} onclick={() => coast.joined = !coast.joined} /></span>{/key}</div>
</div></Plate></div>
<style>
  .cell { height: 160px; } .in { height: 100%; display: flex; flex-direction: column; justify-content: space-between; padding: 12px; box-sizing: border-box; border-radius: var(--glass-surface-radius); background: linear-gradient(transparent 35%, rgb(0 0 0 / .62)); }
  .at { align-self: flex-start; height: 24px; padding-inline: 8px; border-radius: 99px; font: 700 12px/24px var(--font-sans); background: rgb(10 12 18 / .5); backdrop-filter: blur(6px) saturate(1.3); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .3); }
  .foot { display: flex; align-items: flex-end; gap: 12px; } .foot > * { flex: none; } .two { flex: 1 1 0 !important; min-width: 0; padding-left: 4px; } strong { font: 850 20px/24px var(--font-sans) !important; letter-spacing: -.02em; } .two span { color: rgb(255 255 255 / .88); }
</style>
