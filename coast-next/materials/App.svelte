<!-- For You, with the material picker open on it. Close that, and all of For You is made of what was picked. -->
<script lang="ts">
  import ForYou from '../for-you/ForYou.svelte';
</script>

<!-- Nothing to try things with along the foot: the themes stand there. -->
{#snippet panel()}{/snippet}
<ForYou trying {panel} />
