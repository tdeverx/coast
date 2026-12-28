<!-- The foot: only the canvas of an automation has something there, what is under it and its corner. The media bar and the chat stand there by themselves. -->
<script lang="ts">
  import { Dock, Stack } from '../../coastal';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  const core = useCore(), plays = usePlays();
</script>

<Dock at="bottom" wide shown={core.at.page === 'automation' && !core.searching && !plays.playback.whole}>{#if core.at.page === 'automation'}<Stack center gap="nest">{@render core.backstage.hub.below?.()}{@render core.backstage.hub.corner?.()}</Stack>{/if}</Dock>
