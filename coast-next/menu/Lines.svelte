<!-- What stands in the menu, as lines: a step in, all at once, with a picture, or the last two together. -->
<script lang="ts">
  import { Button, Cell, Divider, Icon, Stack, Swap, Tiles } from '../../coastal';
  import { looks, type Menus } from './state.svelte';
  import { inside, type Place } from './splits';
  let { menus, into = $bindable(), leave }: { menus: Menus; /** The place that is a step in. */ into?: string; leave: () => void } = $props();
  const deep = $derived(menus.places.find(({ id }) => id === into)), once = $derived((menus.form === 'once' || menus.form === 'mixed') && !menus.own), pictures = $derived(menus.form === 'pictures' || menus.form === 'mixed');
  const go = (place?: string, part?: string) => { leave(); menus.go({ place, part }); };
  const count = (place: Place) => String(inside(place).length);
  const here = (place?: string, part?: string) => !menus.at.title && menus.at.place === place && (part === undefined || menus.at.part === part);
  /** Only the menu that was picked has the designs. The one of pictures alone stays as it was. */
  const look = $derived(menus.form === 'mixed' ? menus.look : undefined);
  const round = (place: Place) => (place.id === 'music' || place.id === 'audiobook' ? 'square' as const : 'poster' as const);
  const tile = (place: Place, part?: Place) => {
    const of = part ?? place, items = inside(of), opens = !part && !!place.opens, at = here(place.id, part?.id), all = deep?.parts ?? menus.places;
    const way = look === undefined ? undefined : looks[look]!.reads, covers = look !== undefined && !way;
    // Two beside each other, and one that is left over has the whole line.
    const fit = way === 'below' && !(all.length % 2 && all.at(-1)?.id === of.id) ? 'half' as const : 'row' as const;
    return { id: `menu-${of.id}`, label: of.name, icon: of.icon, line: way === 'below' ? undefined : of.line && !way ? `${of.line}, ${items.length}` : String(items.length), fit, reads: way, here: at, opens, says: `${of.name}, ${items.length}`,
      // The check of where you are takes the place of one.
      ...(covers ? { shape: round(of), covers: items.slice(0, at ? 2 : 3).map(({ tall }) => tall) } : { shape: 'behind' as const, art: items[0]?.wide }),
      run: () => (opens ? (into = place.id) : go(place.id, part?.id)) };
  };
</script>

<!-- Over a picture a tint is hard to see, so the one you are in has the check of any line. -->
{#snippet current({ here, reads }: { here: boolean; reads?: string })}{#if here && reads === 'below'}<Button bare size="small" material="glass" icon="check" label="You are here" />{:else if here}<Icon name="check" />{/if}{/snippet}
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
