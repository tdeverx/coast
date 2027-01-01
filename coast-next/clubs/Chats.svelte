<!-- The way into the group chat of a club, the same wherever it stands. It says how much in there is new. -->
<script lang="ts">
  import { Button } from '../../coastal';
  import { app } from './app.svelte';
  import type { Club } from './club.svelte';
  let { club }: { club: Club } = $props();
</script>

<Button bare material="none" icon="chat" label={club.fresh ? `Group chat, ${club.fresh} new` : 'Group chat'} count={club.fresh} onclick={() => app.chat(club)} />
