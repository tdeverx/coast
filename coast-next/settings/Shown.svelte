<!-- For You with the settings open in the sidebar, or `?at=server/people` for a page in Backstage and `?at=you/appearance` for a page in the sidebar. -->
<script lang="ts">
  import ForYou from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  const at = (new URLSearchParams(location.search).get('at') ?? 'you').split('/').filter(Boolean);
  review.on.sfx = review.rate = false;
</script>

<ForYou {at}>{#snippet panel()}{/snippet}</ForYou>
