<!-- How one kind of card looks: its shape, the name under it, and which badge goes where, one line for each corner. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Cell, Cells, Picker, Stack, Switch, corners, type Corner } from 'coastal';
  import { badges, colouredAtFirst, kindsOf, signs, standard, type Kind } from './badges';
  import { page } from '$app/state';
  import { places, shapes, type Shape } from './places.svelte';
  import { samples } from './samples';
  let { kind, onkind, sample, onsample, stands }: {
    kind: Kind;
    /** Goes on with another kind. */
    onkind?: (kind: Kind) => void;
    /** Which example is being looked at, where there is one to look at. */
    sample?: string;
    onsample?: (id: string) => void;
    /** What that example stands on, as lines beside those. */
    stands?: Snippet;
  } = $props();
  const names: Record<Corner, string> = { 'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right' };
  const called: Record<Shape, string> = { poster: 'Poster', wide: 'Wide', square: 'Square', circle: 'Circle' };
  const now = $derived(places.now[kind]), look = $derived(places.looks(kind));
  /** What has a place and an icon that can take a colour. */
  const here = $derived(badges.filter(({ id, tone }) => tone && corners.some((corner) => now[corner]?.includes(id))));
  /** Where it is by now, for one that would leave another corner. */
  const elsewhere = (id: string, corner: Corner) => { const at = corners.find((one) => one !== corner && now[one]?.includes(id)); return at && names[at]; };
</script>

<Stack>
  {#if onkind || onsample}<Cells title="Card">
    {#if onkind}<Picker icon={signs[kind]} label="Kind" value={kind} options={kindsOf(page.data).map(({ id, label }) => ({ value: id, label, icon: signs[id] }))} onchange={(id) => onkind(id as Kind)} />{/if}
    {#if onsample}<Picker icon="eye" label="Shown with" value={sample} options={samples.map(({ id, label }) => ({ value: id, label }))} onchange={(id) => onsample(String(id))} />{/if}
    {@render stands?.()}
  </Cells>{/if}
  <Cells title="Look">
    {#if shapes[kind].length > 1}<Picker icon="crop" label="Shape" value={places.shape(kind)} options={shapes[kind].map((value) => ({ value, label: called[value] }))} onchange={(shape) => places.look(kind, { shape: shape === shapes[kind][0] ? undefined : (shape as Shape) })} onreset={look.shape ? () => places.look(kind, { shape: undefined }) : undefined} />{/if}
    <Cell icon="subtitles" label="Name under it" onreset={look.caption === undefined ? undefined : () => places.look(kind, { caption: undefined })}><Switch bind:on={() => places.caption(kind), (caption) => places.look(kind, { caption })} /></Cell>
  </Cells>
  <Cells title="Badges" message={places.failed ? 'This could not be kept. Try again.' : 'A corner shows the first of its badges that has something to say.'}>
    {#each corners as corner (corner)}
      <Picker label={names[corner]} empty="Nothing" options={badges.filter(({ on }) => on.includes(kind)).map(({ id, label, icon, group }) => ({ value: id, label, icon, group, line: elsewhere(id, corner) }))}
        bind:value={() => [...(now[corner] ?? [])], (ids) => places.set(kind, corner, ids as string[])}
        onreset={(now[corner] ?? []).join() === (standard[kind][corner] ?? []).join() ? undefined : () => places.set(kind, corner, [...(standard[kind][corner] ?? [])])} />
    {/each}
  </Cells>
  {#if here.length}<Cells title="In colour">
    {#each here as { id, label, icon } (id)}
      <Cell {icon} {label} onreset={places.coloured(id) === colouredAtFirst(id) ? undefined : () => places.colour(id, colouredAtFirst(id))}><Switch bind:on={() => places.coloured(id), (on) => places.colour(id, on)} /></Cell>
    {/each}
  </Cells>{/if}
  <Cells label="All of it"><Cell icon="retry" label="Back to the default" disabled={!places.changed(kind)} onclick={() => places.back(kind)} /></Cells>
</Stack>
