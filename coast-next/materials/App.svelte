<!-- For You, with the theme picker open beside it in the settings. All of For You is made of what is picked. `#light`, `#plain` and `#light-plain` open it that way. -->
<script lang="ts">
  import type { Hub } from '../hub/sidebar.svelte';
  import ForYou from '../for-you/ForYou.svelte';
  import Opened from './Opened.svelte';
</script>

<!-- Nothing to try things with along the foot: the themes stand there. -->
{#snippet panel(hub: Hub)}<Opened themes={hub.themes} />{/snippet}
<ForYou playing at={['you', 'look', 'material']} {panel} />
