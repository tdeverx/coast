<!-- For You, with the theme picker open beside it in the settings. All of For You is made of what is picked. -->
<script lang="ts">
  import ForYou from '../for-you/ForYou.svelte';
</script>

<!-- Nothing to try things with along the foot: the themes stand there. -->
{#snippet panel()}{/snippet}
<ForYou playing at={['you', 'appearance', 'material']} {panel} />
