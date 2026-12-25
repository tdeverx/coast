<!-- Something that was earned, with a front and a back. Turns over when it is pressed. -->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  let { front, back, name, turns = false }: {
    /** Both sides as a picture, with nothing round the coin. */
    front: string;
    back: string;
    /** For a screen reader. */
    name: string;
    /** It can be turned over. Leave it out in a `Widget` that is pressed as a whole. */
    turns?: boolean;
  } = $props();
  const { follow } = useMotion(), answer = useAnswer(() => turns, () => false);
  let over = $state(false);
  // by hand: half a turn shows the back, and a twentieth of one says that it turns
  const turn = $derived((over ? 180 : 0) + (answer.steps ? 18 : 0));
</script>

{#snippet sides()}<span class="sides" {@attach follow('--turn', () => turn, 'carry', 'deg')}><img src={front} alt="" draggable="false" /><img class="back" src={back} alt="" draggable="false" /></span>{/snippet}
{#if turns}<button class="coin" type="button" aria-label={`${name}, turn it over`} aria-pressed={over} onclick={() => (over = !over)} {@attach answer.watch}>{@render sides()}</button>{:else}<span class="coin" role="img" aria-label={name}>{@render sides()}</span>{/if}

<style>
  .coin { --across: min(100cqw, 100cqh); position: absolute; left: calc((100cqw - var(--across)) / 2); top: calc((100cqh - var(--across)) / 2); width: var(--across); height: var(--across); padding: 0; border: 0; border-radius: var(--radius-round); background: none; }
  button { cursor: pointer; }
  .sides { --turn: 0turn; position: absolute; inset: 0; transform-style: preserve-3d; rotate: y var(--turn); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; backface-visibility: hidden; }
  .back { rotate: y 0.5turn; }
</style>
