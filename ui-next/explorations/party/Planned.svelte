<!-- A party you have said yes to. The same card as the one you are in, only as high as what is in it. -->
<script lang="ts">
  import { titles } from '../shared/data'; import Red from './Red.svelte'; import Tall from './Tall.svelte'; import { planned, useParty } from './party.svelte';
  let { bare }: { /** Its picture is somewhere else right now. */ bare: boolean } = $props();
  const party = useParty();
</script>
<div class="planned" class:bare data-party="planned"><Tall film={planned.title} who={planned.people} label={`${titles[planned.title].name}, ${planned.when}. You are going`} onclick={e => party.see(e, 'planned')}>
  {#snippet line()}{planned.when}{/snippet}
  <Red actionSize="badge" contentSpec={{ text: 'Can’t go' }} onclick={() => party.going = false} />
</Tall></div>
<style>.bare :global(.under img) { opacity: 0 !important; }</style>
