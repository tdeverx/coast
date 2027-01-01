<!-- The one button a new club leads to, at the foot of the sidebar, as for a party. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button } from 'coastal';
  import type { Hub } from '../hub/hub.svelte';
  import { shownOf } from '../titles';
  import { workOf } from './adding.svelte';
  let { hub }: { hub: Hub } = $props();
  const { clubs } = $derived(hub), { adding } = $derived(clubs);
  const missing = $derived(!adding?.who.length ? 'Pick who is in it' : !adding.titles.length ? 'Pick something to begin with' : undefined);
  /** One without a name goes by what it begins with. by hand: as long as a name can be */
  const name = $derived(adding?.name.trim() || (adding?.titles[0] ? `The ${shownOf(adding.titles[0]).name} club`.slice(0, 40) : ''));
  const start = async () => {
    if (!adding) return;
    const club = await clubs.start({ name, friends: adding.who, titles: adding.titles.map(workOf) });
    if (club) { hub.close(); void goto(`/clubs/${club.id}`); }
  };
</script>

{#if adding}<Button tinted tone="success" label={missing ?? 'Start the club'} disabled={!!missing} busy={clubs.busy} onclick={start} />{/if}
