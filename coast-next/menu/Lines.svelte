<!-- What stands in the menu, as lines: a step in, all at once, with a picture, or the last two together. -->
<script lang="ts">
  import { Button, Cell, Divider, Stack, Swap, Tiles } from '../../coastal';
  import type { Menus } from './state.svelte';
  import { inside, type Place } from './splits';
  let { menus, into = $bindable(), leave }: { menus: Menus; /** The place that is a step in. */ into?: string; leave: () => void } = $props();
  const deep = $derived(menus.places.find(({ id }) => id === into)), once = $derived((menus.form === 'once' || menus.form === 'mixed') && !menus.own), pictures = $derived(menus.form === 'pictures' || menus.form === 'mixed');
  const go = (place?: string, part?: string) => { leave(); menus.go({ place, part }); };
  const count = (place: Place) => String(inside(place).length);
  const here = (place?: string, part?: string) => !menus.at.title && menus.at.place === place && (part === undefined || menus.at.part === part);
  /** Only the menu that was picked has the designs. The one of pictures alone stays as it was. */
  const drawn = $derived(menus.form === 'mixed');
  const tile = (place: Place, part?: Place) => {
    const of = part ?? place, items = inside(of), opens = !part && !!place.opens, square = of.id === 'music' || of.id === 'audiobook';
    return { id: `menu-${of.id}`, label: of.name, icon: of.icon, line: of.line && !drawn ? `${of.line}, ${items.length}` : String(items.length), says: `${of.name}, ${items.length}`, fit: 'row' as const, here: here(place.id, part?.id), opens,
      ...(drawn && menus.art === 'covers' ? { shape: square ? 'square' as const : 'poster' as const, covers: items.slice(0, 4).map(({ tall }) => tall) } : { shape: 'behind' as const, art: items[0]?.wide }),
      ...(drawn && { lays: menus.lay as 'line', reads: menus.art === 'covers' ? undefined : menus.art as 'side' }),
      run: () => (opens ? (into = place.id) : go(place.id, part?.id)) };
  };
</script>

<!-- Over a picture a tint is hard to see, so the one you are in has a badge, like on a card. -->
{#snippet current({ here }: { here: boolean })}{#if here}<Button bare size="small" material="glass" icon="check" label="You are here" />{/if}{/snippet}
{#snippet lines(place: Place)}{#each place.parts ?? [] as part (part.id)}<Cell icon={part.icon} label={part.name} value={part.page ? undefined : count(part)} pressed={here(place.id, part.id)} onclick={() => go(place.id, part.id)} />{/each}{/snippet}

<Swap id={deep?.id ?? 'all'} what={{ deep }}>{#snippet children({ deep }, now)}<Stack gap="tight">
  {#if deep}
    <Cell icon="left" label={deep.name} onclick={() => (into = undefined)} />
    {#if pictures}<Tiles tiles={deep.parts!.map((part) => tile(deep, part))} {now} empty="" onpick={({ run }) => run()} end={current} />{:else}{@render lines(deep)}{/if}
  {:else}
    {#if once}
      <!-- What is not part of the split takes one line, so the places have the rest. -->
      <Cell label="Pages" only>
        <Button bare material="none" icon="home" label="For You" pressed={here()} onclick={() => go()} />
        {#each menus.always as { id, name, icon } (id)}<Button bare material="none" {icon} label={name} pressed={here(id)} onclick={() => go(id)} />{/each}
      </Cell>
      <Divider />
    {:else if !menus.split.own && menus.form !== 'strip'}<Cell icon="home" label="For You" pressed={here()} onclick={() => go()} />{/if}
    {#if menus.form !== 'strip'}
      {#if pictures}<Tiles tiles={menus.places.map((place) => tile(place))} {now} empty="" onpick={({ run }) => run()} end={current} />
      {:else}{#each menus.places as place (place.id)}
        {#if place.opens && once}<Cell heading label={place.name} />{@render lines(place)}
        {:else}<Cell icon={place.icon} label={place.name} line={place.line} value={place.opens ? undefined : count(place)} pressed={place.opens ? undefined : here(place.id)} opens={place.opens} onclick={() => (place.opens ? (into = place.id) : go(place.id))} />{/if}
      {/each}{/if}
    {/if}
    {#if !once && menus.always.length}{#if menus.form !== 'strip'}<Divider />{/if}{#each menus.always as { id, name, icon } (id)}<Cell {icon} label={name} pressed={here(id)} onclick={() => go(id)} />{/each}{/if}
  {/if}
</Stack>{/snippet}</Swap>
