<!-- The one demo of Coast, with other ways to go from page to page. Everything else in it is that demo. -->
<script lang="ts">
  import Core from '../core/App.svelte';
  import Film from './Film.svelte';
  import { hear } from './going.svelte';
  import Tries from './Tries.svelte';
  import Turns from './Turns.svelte';
</script>

<svelte:window onclickcapture={hear} />
{#snippet tries()}<Tries />{/snippet}
<Core turns={Turns} over={Film} {tries} />
