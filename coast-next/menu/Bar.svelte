<!-- The top left: the menu in the form that was picked, and the search, which says where each thing lives. -->
<script lang="ts">
  import { Button, Cell, Divider, Fold, Search, Segmented, Stack, Tiles, screen } from '../../coastal';
  import Lines from './Lines.svelte';
  import { inside, type Place } from './splits';
  import type { Menus } from './state.svelte';
  let { menus, room }: { menus: Menus; room?: number } = $props();
  let into: string | undefined = $state();
  $effect.pre(() => { if (menus.open) into = undefined; });
  const mixed = $derived(menus.form === 'mixed'), named = $derived(menus.form === 'named'), strip = $derived(menus.form === 'strip' && !screen.phone);
</script>

{#snippet line(place: Place)}
  {#snippet parts()}{#each place.parts ?? [] as part (part.id)}<Cell icon={part.icon} label={part.name} pressed={menus.at.part === part.id} onclick={() => menus.go({ place: place.id, part: part.id })} />{/each}{/snippet}
  <Cell icon={place.icon} label={place.name} value={place.opens ? undefined : String(inside(place).length)} pressed={place.opens ? undefined : menus.at.place === place.id} menu={place.opens ? parts : undefined} onclick={place.opens ? undefined : () => menus.go({ place: place.id })} />
{/snippet}
{#snippet pages()}
  {#if !menus.split.own}<Cell icon="home" label="For You" pressed={!menus.at.place && !menus.at.title} onclick={() => menus.go({})} />{/if}
  {#each menus.places as place (place.id)}{@render line(place)}{/each}
  {#if menus.always.length}<Divider />{#each menus.always as place (place.id)}<Cell icon={place.icon} label={place.name} pressed={menus.at.place === place.id} onclick={() => menus.go({ place: place.id })} />{/each}{/if}
{/snippet}

<Stack across>
  {#if named && !(screen.phone && menus.search)}
    {#if menus.before && !screen.phone}<Button bare icon="left" label="Back to {menus.before}" onclick={menus.back} />{/if}
    <Button icon={menus.icon} label={menus.name} menu={pages} />
  {/if}
  <Search open={menus.search} label="Search" about="Places and titles" hint="Search" {room} small={screen.phone && (mixed ? 'beside' : named)} over={menus.open} query={menus.query} list={menus.query.trim() ? menus.found : undefined} view="found"
    active={menus.found[menus.cursor]?.id} bind:input={menus.input} onopen={menus.show} onclose={menus.hide} ontype={(text) => { menus.query = text; menus.cursor = 0; }} onback={() => {}} onkeydown={menus.keydown}>
    {#snippet start(taken, glass)}{#if !named}<Fold icon={mixed ? menus.stands?.icon ?? 'home' : 'menu'} label="Pages" says={mixed ? menus.stands?.name ?? 'For You' : undefined} bind:open={() => menus.open, (open) => { if (open || !menus.held) menus.open = open; }} before={menus.before} onreturn={menus.back} onback={into ? () => (into = undefined) : undefined} {taken} into={glass}>{#snippet children(leave)}<Lines {menus} bind:into {leave} />{/snippet}</Fold>{/if}{/snippet}
    {#snippet children(list, now)}<Tiles tiles={list} {now} lit={menus.cursor} empty="Nothing called that" onpick={menus.pick} onpoint={(at) => (menus.cursor = at)} />{/snippet}
  </Search>
  {#if strip && !menus.search}<Segmented label="Places" options={menus.along} bind:value={() => menus.at.place ?? '', (place) => menus.go({ place: place || undefined })} />{/if}
</Stack>
