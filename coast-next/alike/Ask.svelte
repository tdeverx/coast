<!-- 7. All your friends at once: who is most like you, and who to ask about what. Under each stands what they loved there and you have not seen. -->
<script lang="ts">
  import { Page } from '../../coastal';
  import Alike from './Alike.svelte';
  import Asked from './Asked.svelte';
  import { asks } from './asks';
</script>

<Page>
  <Alike />
  {#each asks as ask (ask.id)}<Asked {ask} />{/each}
</Page>
