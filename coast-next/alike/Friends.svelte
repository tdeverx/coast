<!-- What Friends gets from number 7: a row for each friend with what to ask them about. They go among the rows that page has today, which are not drawn here. -->
<script lang="ts">
  import { Page } from '../../coastal';
  import Asked from './Asked.svelte';
  import { each } from './asks';
</script>

<Page>{#each each as ask (ask.id)}<Asked {ask} />{/each}</Page>
