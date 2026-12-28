<!-- The parties someone goes to, on Upcoming by themselves: each a ticket that opens its page in the sidebar. -->
<script lang="ts">
  import { Section } from 'coastal';
  import type { PlannedParty } from '#lib/planning/parties.js';
  import { planning } from '../planning/opening';
  import { faceOf, whenOf } from '../planning/planning.svelte';
  import Ticket from '../planning/Ticket.svelte';
  let { parties }: { parties: PlannedParty[] } = $props();
</script>

<Section title="Parties">{#each parties as party (party.id)}<Ticket {party} wide={false} when={whenOf(party)} startsAt={party.startsAt} faces={[party.host, ...party.asked.filter(({ answer }) => answer === 'yes')].map(faceOf)} onclick={() => planning.see(party.id)} />{/each}</Section>
