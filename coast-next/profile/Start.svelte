<!-- What stands at the top left: the way back, the menu with what this page can be set to at its end, and the search, put together as in `core/Bar.svelte`, which takes its place once that is settled. The hero says whose page it is, so the menu doesn't. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Cell, Divider, Fold, Search, Stack, Swap, Tiles, screen, type IconName, type TileContent } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import type { Title } from '../search/brain/library';
  import { kinds, type Kind } from './data';
  let { says, before, onreturn, onprofile, kind = $bindable(), filters = true, searching = $bindable(false), room }: {
    /** Whose page it is, where no hero says so. */
    says?: string;
    /** Where the way back leads, when there is one. */
    before?: string;
    onreturn?: () => void; onprofile: () => void;
    kind: Kind;
    /** Whether there is anything to filter here. */
    filters?: boolean;
    searching?: boolean;
    room?: number;
  } = $props();
  let menu = $state(false), setting = $state(false), query = $state(''), lit = $state(0), input = $state<HTMLInputElement>();
  $effect.pre(() => { if (menu) setting = false; });
  const named = $derived(kind === 'all' ? undefined : kinds.find(({ value }) => value === kind)!.label);
  const pages: { icon: IconName; label: string }[] = [{ icon: 'home', label: 'For You' }, { icon: 'film', label: 'Library' }, { icon: 'calendar', label: 'Calendar' }, { icon: 'bookmark', label: 'Later' }];
  const tile = (title: Title): TileContent => ({ id: `found-${title.id}`, label: title.name, line: pool.factsOf(title), icon: 'film', fit: 'row', art: pool.tallOf(title), shape: 'poster' });
  const found = $derived(query.trim() ? pool.screen.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6).map(tile) : undefined);
  const show = async () => { searching = true; menu = false; await tick(); if (matchMedia('(pointer: fine)').matches) input?.focus({ preventScroll: true }); };
  const leave = () => { searching = false; query = ''; lit = 0; };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); return leave(); } const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (!by || !found?.length) return; event.preventDefault(); lit = (lit + by + found.length) % found.length; };
</script>

{#snippet pagesIn(taken: boolean, into: HTMLElement | undefined)}
  <Fold icon={says ? 'user' : 'menu'} label="Pages" says={[says, !screen.phone && named].filter(Boolean).join(', ') || undefined} pressed={!!named} bind:open={menu} {before} {onreturn} onback={setting ? () => (setting = false) : undefined} {taken} {into}>{#snippet children(leave)}
    <Swap id={setting ? 'kind' : 'all'} what={{ setting }}>{#snippet children({ setting: inside }: { setting: boolean })}<Stack gap="tight">
      {#if inside}
        <Cell icon="left" label="Kind" onclick={() => (setting = false)} />
        {#each kinds as { value, label } (value)}<Cell {label} pressed={kind === value} onclick={() => { kind = value; setting = false; }} />{/each}
      {:else}
        {#each pages as page (page.label)}<Cell {...page} onclick={leave} />{/each}<Cell icon="user" label="Your profile" onclick={() => { leave(); onprofile(); }} />
        {#if filters}<Divider /><Cell icon="layers" label="Kind" value={named ?? 'Everything'} opens onclick={() => (setting = true)} />{/if}
        {#if filters && named}<Cell icon="refresh" label="Back to normal" onclick={() => (kind = 'all')} />{/if}
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}

<Search open={searching} label="Search" about="Titles" hint="Search" {query} small={screen.phone && 'beside'} {room} over={menu} list={found} view="found" active={found?.[lit]?.id} bind:input
  onopen={show} onclose={leave} ontype={(text) => { query = text; lit = 0; }} onback={leave} onkeydown={keys} start={pagesIn}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} {lit} empty="Nothing called that" onpick={leave} onpoint={(at) => (lit = at)} />{/snippet}
</Search>
