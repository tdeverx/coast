<!-- When a club meets, each as a ticket. Pressed, you come or you don't. -->
<script lang="ts">
  import { Button, Section, Stub } from '../../coastal';
  import { YOU, dated, faces, wideOf, type Club } from './club.svelte';
  import Thing from './Thing.svelte';
  let { club, title = 'The next evenings', from = 0 }: { club: Club; title?: string; from?: number } = $props();
  const nights = $derived(club.nights.slice(from));
</script>

{#if nights.length}
  <Section {title}>
    {#each nights as night (night.id)}
      {@const come = () => club.come(night)}
      <Stub day={`${dated(night.days)}, ${night.time}`} line={night.coming.includes(YOU) ? 'You are coming' : 'Are you coming?'} faces={faces(night.coming).slice(0, 5)} art={wideOf(night.title)} onclick={come}>
        <Thing of={night.title} shape="wide" art={wideOf(night.title)} caption="inside" line={night.line} action={{ icon: night.coming.includes(YOU) ? 'close' : 'check', label: night.coming.includes(YOU) ? 'I can’t come' : 'I’m coming', onclick: come }} onclick={come} />
      </Stub>
    {/each}
  </Section>
{/if}
