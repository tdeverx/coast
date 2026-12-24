<!-- A moment to change your mind. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Label from '../../../components/Label.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { people, titles } from '../../shared/data'; import { useStage } from '../stage.svelte'; const stage = useStage(), moves = useMoves();
  const text = $derived(stage.stopped ? `Stopped ${people[stage.stopped.stream.who].name}` : stage.refused ? `Turned down ${titles[stage.refused.wish.id].name}` : '');
</script>
<div in:moves.pop out:moves.fold><Plate><div class="undo"><Label scale="small" {text} icon="closeCircle" /><Button actionSize="badge" contentSpec={{ text: 'Undo' }} onclick={() => stage.undoBack()} /></div></Plate></div>
<style>.undo { height: 44px; display: flex; align-items: center; justify-content: space-between; padding-inline: 12px 9px; }</style>
