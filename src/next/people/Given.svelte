<!-- What everyone on the server gets, for whoever has no other answer from their group or of their own. -->
<script lang="ts">
  import { Cells, Stack } from 'coastal';
  import { featureRights } from '#lib/auth/rights.js';
  import RightLine from './RightLine.svelte';
  import type { People } from './roster.svelte';
  let { people }: { people: People } = $props();
</script>

<Stack>
  <Cells title="In Coast" message="A group can have more or less than this.">
    {#each featureRights as right (right.id)}
      <RightLine {right} disabled={!people.may.change} value={people.gets?.[right.id] ?? false} line={right.id === 'sharing' ? 'Only admins, others get it from their group' : undefined}
        onchange={(value) => void people.give({ [right.id]: value === true })} />
    {/each}
  </Cells>
</Stack>
