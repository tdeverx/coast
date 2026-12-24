<!-- The one that is being looked at, in the middle, the way its options are set now. -->
<script lang="ts">
  import Plate from '../../tools/Plate.svelte';
  import Screen from '../../tools/Screen.svelte';
  import { examples } from '../examples';
  import { titles } from '../made-up';
  import type { Entry } from '../read';
  import { aboutOf, screenOf, type Reference } from '../state.svelte';
  let { reference, entry, half = false, away = false }: { reference: Reference; entry: Entry; /** Above its options, on a small screen. */ half?: boolean; /** It stands above its options now, so here it is only the room. */ away?: boolean } = $props();
  const behind = $derived(titles.find(({ id }) => id === reference.background)?.wide), pattern = $derived(reference.background === 'pattern' ? reference.pattern : undefined);
  const about = $derived(aboutOf(entry)), given = $derived(reference.given(entry)), Example = $derived(examples[entry.name]?.default);
</script>

{#if away}<Plate stage="screen" />
{:else}{#key reference.again}
{#if about.screen}<Screen fit={half} width={reference.width} src={screenOf(entry.name, given)} label={entry.name} />
{:else if Example}<Plate stage={half ? 'half' : 'screen'} art={behind} {pattern} wide={about.wide} width={reference.width}><Example options={given} change={(name, value) => reference.change(entry, name, value)} /></Plate>{/if}
{/key}{/if}
