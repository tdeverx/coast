<!-- All the library can be sorted and filtered by. It stands in the search, before what closes it, and the search says what is set. -->
<script lang="ts">
  import NarrowButton from '../NarrowButton.svelte';
  import { useBar } from './bar.svelte';
  const bar = useBar();
</script>

<NarrowButton narrow={bar.narrow} />
