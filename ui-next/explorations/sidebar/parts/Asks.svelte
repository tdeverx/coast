<script lang="ts">
  import { flip } from 'svelte/animate';
  import Ask from './Ask.svelte';
  import Plate from '../../shared/Plate.svelte';
  import Label from '../../../components/Label.svelte';
  import Button from '../../../components/Button.svelte';
  import { useHub } from '../system/hub.svelte';
  import { useMoves } from '../../../system/feel';
  let { max = 9, compact = false }: { max?: number; compact?: boolean } = $props();
  const hub = useHub(), moves = useMoves();
</script>
<div class="asks">
  {#if hub.answered}{#key hub.answered.ask.id}
    <div out:moves.fold in:moves.pop><Plate><div class="undo"><Label scale="small" text={hub.answered.yes ? hub.answered.ask.kind === 'party' ? 'You’re in' : 'Accepted' : 'Declined'} icon={hub.answered.yes ? 'checkCircle' : 'closeCircle'} /><Button actionSize="badge" contentSpec={{ text: 'Undo' }} onclick={() => hub.undo()} /></div></Plate></div>
  {/key}{/if}
  {#each hub.asks.slice(0, max) as ask (ask.id)}<div out:moves.fold in:moves.pop animate:flip={moves.flip}><Ask {ask} compact={compact || ask.kind !== 'party'} /></div>{/each}
</div>
<style>.asks { display: grid; gap: var(--hub-gap); } .undo { height: 44px; display: flex; align-items: center; justify-content: space-between; padding-inline: 12px 9px; }</style>
