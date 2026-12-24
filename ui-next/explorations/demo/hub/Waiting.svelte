<!-- People and requests waiting on you, and a moment to change your mind. Parties have their own cell. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import Ask from '../../sidebar/parts/Ask.svelte'; import Plate from '../../shared/Plate.svelte'; import Label from '../../../components/Label.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { useCoast } from '../coast.svelte';
  const coast = useCoast(), moves = useMoves(), list = $derived(coast.asks.filter(a => a.kind !== 'party'));
</script>
{#if list.length || coast.answered}<div class="asks">
  {#if coast.answered}{#key coast.answered.ask.id}<div out:moves.fold in:moves.pop><Plate><div class="undo"><Label scale="small" text={coast.answered.yes ? 'Accepted' : 'Declined'} icon={coast.answered.yes ? 'checkCircle' : 'closeCircle'} /><Button actionSize="badge" contentSpec={{ text: 'Undo' }} onclick={() => coast.undo()} /></div></Plate></div>{/key}{/if}
  {#each list as ask (ask.id)}<div out:moves.fold in:moves.pop animate:flip={moves.flip}><Ask {ask} compact /></div>{/each}</div>{/if}
<style>.asks { display: grid; gap: var(--hub-gap); } .undo { height: 44px; display: flex; align-items: center; justify-content: space-between; padding-inline: 12px 9px; }</style>
