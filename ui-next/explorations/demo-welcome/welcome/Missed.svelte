<!-- Skipped it? It waits in your hub until you have seen it through. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { useMoves } from '../../../system/feel'; import { useStage } from '../stage.svelte'; const stage = useStage(), moves = useMoves();
</script>
{#if stage.skipped}<div in:moves.pop out:moves.fold><Plate art={stage.stories[0]?.art} label="While you were away" onclick={() => stage.greet()}><div class="row"><span class="ic"><Icon name="history" /></span><span class="two"><strong>While you were away</strong><span>{stage.stories.length} {stage.stories.length === 1 ? 'thing' : 'things'}</span></span></div></Plate></div>{/if}
<style>.row { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 8px 12px; } .ic { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: rgb(255 255 255 / .12); } .ic :global(svg) { width: 18px; height: 18px; } .two { text-shadow: 0 1px 6px rgb(0 0 0 / .5); }</style>
