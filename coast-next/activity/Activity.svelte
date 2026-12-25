<!-- The hub, open on Activity. The button top left makes the next thing happen. -->
<script lang="ts">
  import { Button } from '../../coastal';
  import Hub from '../hub/Hub.svelte';

  const coming = ['party', 'loved', 'job', 'plan', 'ready', 'trakt', 'race'];
  let next = 0;
</script>

<Hub at="activity">
  {#snippet start(history)}<Button icon="sparkle" label="Something happens" onclick={() => history.say(coming[next++ % coming.length])} />{/snippet}
</Hub>
