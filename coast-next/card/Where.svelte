<!-- Which badge goes where, for one kind of card. One line for each corner. -->
<script lang="ts">
  import { Cell, Cells, Picker, Stack, corners, type Corner } from '../../coastal';
  import { badges, standard, type Kind } from './badges';
  import { places } from './places.svelte';
  let { kind }: { kind: Kind } = $props();
  const names: Record<Corner, string> = { 'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right' };
  const now = $derived(places.now[kind]);
  /** Where it is by now, for one that would leave another corner. */
  const elsewhere = (id: string, corner: Corner) => { const at = corners.find((one) => one !== corner && now[one]?.includes(id)); return at && names[at]; };
</script>

<Stack>
  <Cells label="Corners" message="A corner shows the first of its badges that has something to say.">
    {#each corners as corner (corner)}
      <Picker label={names[corner]} empty="Nothing" options={badges.filter(({ on }) => on.includes(kind)).map(({ id, label, icon }) => ({ value: id, label, icon, line: elsewhere(id, corner) }))}
        bind:value={() => [...(now[corner] ?? [])], (ids) => places.set(kind, corner, ids as string[])}
        onreset={(now[corner] ?? []).join() === (standard[kind][corner] ?? []).join() ? undefined : () => places.set(kind, corner, [...(standard[kind][corner] ?? [])])} />
    {/each}
  </Cells>
  <Cells label="All corners"><Cell icon="retry" label="Back to the default" disabled={!places.changed(kind)} onclick={() => places.back(kind)} /></Cells>
</Stack>
