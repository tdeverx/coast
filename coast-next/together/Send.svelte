<!-- Who something goes to, in the sidebar. Picked, the line for the words that go with it stands in its place. -->
<script lang="ts">
  import { Cell, Cells } from '../../coastal';
  import { names, someone, type Thing } from './data';
  import { useCompany } from './state.svelte';
  let { thing }: { thing: Thing } = $props();
  const company = useCompany();
</script>

<Cells label="Friends">{#each names.map(someone) as { name, face, match } (name)}<Cell art={face.art} label={name} line={`${match}% alike`} opens onclick={() => company.sendTo(thing, name)} />{/each}</Cells>
