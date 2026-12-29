<!-- Asks one of your friends into your home. They say yes or no in their own Coast. -->
<script lang="ts">
  import PickFriend from '../../card/asks/PickFriend.svelte';
  import { homes } from './homes.svelte';
  let { onclose }: { onclose: () => void } = $props();
</script>

<PickFriend title="Ask a friend to join" message="They get a week to say yes or no, and keep their own account." none="Add them as a friend first." yes="Ask" busy="Asking" onsend={(friend) => homes.ask(friend)} {onclose} />
