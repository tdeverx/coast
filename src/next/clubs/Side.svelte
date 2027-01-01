<!-- A club in the sidebar: a new one, who is in it and what it is on, or something to suggest or begin. -->
<script lang="ts">
  import type { Hub } from '../hub/hub.svelte';
  import About from './About.svelte';
  import Add from './Add.svelte';
  let { hub, at }: { hub: Hub; /** `new`, or one of the others with the id of its club. */ at: string } = $props();
  const what = $derived(at.split(':')[0]), id = $derived(at.split(':')[1]), club = $derived(id ? hub.clubs.of(id) : undefined), { adding } = $derived(hub.clubs);
</script>

{#if what === 'about' && club}<About {hub} id={club.id} />
{:else if adding}<Add {hub} {adding} {club} />{/if}
