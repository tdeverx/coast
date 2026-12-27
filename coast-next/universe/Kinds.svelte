<script lang="ts">
  import { Button, Cell, Cells } from '../../coastal';
  import { kinds, other } from './other.svelte';
</script>

{#snippet all()}<Cells>{#each kinds as { id, label, name } (id)}<Cell {label} line={name} pressed={id === other.id} onclick={() => other.pick(id)} />{/each}</Cells>{/snippet}
<Button icon="layers" label={other.kind.label} opens="menu" menu={all} />
