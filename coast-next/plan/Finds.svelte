<!-- The site's own search, as wide as the sidebar: the same line, the same glass under it and the same results, with only what everyone could watch together. What stands under it before anything is typed are suggestions. A concept. -->
<script lang="ts">
  import { Button, Search, Tiles, type TileContent } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import { here, long, type Plan } from './plan.svelte';
  import { spoken } from '../spruce/data';
  let { plan, open = $bindable(false) }: { plan: Plan; open?: boolean } = $props();
  type Found = TileContent & { title: Title };
  let query = $state(''), at = $state(0), said = $state<string>(), room = $state(0), input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  const has = (one: Title) => plan.titles.some(({ id }) => id === one.id);
  const words = $derived(query.trim().toLowerCase());
  /** The best answer is the big one, as it is on the site. Names that start with it come first. */
  const found = $derived(!words ? [] : here.filter(({ name }) => name.toLowerCase().includes(words)).toSorted((one, other) => Number(other.name.toLowerCase().startsWith(words)) - Number(one.name.toLowerCase().startsWith(words))).slice(0, 6).map((title, i): Found => ({
    title, id: `find-${title.id}`, label: title.name, line: spoken(long(title)), icon: 'film', ...(i ? { fit: 'row', art: title.tall ?? undefined, shape: 'poster' } : { fit: 'banner', art: title.wide ?? undefined, shape: 'behind' }),
  })));
  $effect(() => { if (open) input?.focus(); });
  const close = () => { open = false; query = ''; input?.blur(); };
  let clock: ReturnType<typeof setTimeout> | undefined;
  const pick = ({ title }: Found) => { said = has(title) ? `${title.name} is off` : `${title.name} is on`; plan.shows(title, true); query = ''; at = 0; input?.focus(); clearTimeout(clock); clock = setTimeout(() => { said = undefined; }, 1600); };
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by) { event.preventDefault(); at = Math.max(0, Math.min(found.length - 1, at + by)); }
    else if (event.key === 'Enter' && found[at]) { event.preventDefault(); pick(found[at]!); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (query) query = ''; else close(); }
  };
</script>

<div class="finds" bind:clientWidth={room}>
  <Search {open} label="Search for something to watch" about="What you could watch together" {said} hint="Search" {query} {room} foot list={words ? found : undefined} view="found" active={found[at]?.id} bind:input bind:element={button}
    onopen={() => (open = true)} onclose={close} ontype={(text) => { query = text; at = 0; }} onback={() => {}} onkeydown={keys}>
    {#snippet children(list, now)}<Tiles tiles={list} {now} lit={at} empty="Nothing called that" onpick={pick} onpoint={(to) => (at = to)}>{#snippet end({ title })}{#if has(title)}<Button bare size="small" material="glass" icon="check" label="In your night" />{/if}{/snippet}</Tiles>{/snippet}
  </Search>
</div>

<style>
  .finds { display: grid; justify-items: center; }
</style>
