<!-- Who and what an automation leaves alone. A title is looked up in the library. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Field, Picker } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import type { Skips } from '#lib/automations/ready.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Everything } from '../people/access';
  import { nameOf } from '../people/access';
  import { shownOf } from '../titles';
  import type { Stands } from './words';
  let { skips, standing, onset }: {
    skips: Skips;
    /** Whoever is known here already, for an admin who does not get to People. */
    standing: Stands[];
    onset: (skips: Skips) => void;
  } = $props();
  type Choice = { value: string; label: string; art?: string };
  let everyone = $state.raw<Choice[]>(), titles = $state.raw<Record<string, Choice>>({}), found = $state.raw<string[]>([]), looked = $state(''), busy = $state(false);
  const get = <T>(path: string) => api<T>(path, undefined, 'GET');
  const keep = (items: ShelfItem[]) => { titles = { ...titles, ...Object.fromEntries(items.map((item) => { const { id, name, tall } = shownOf(item); return [id, { value: id, label: name, art: tall || undefined }]; })) }; };
  $effect(() => untrack(() => void get<Everything>('admin/people').then(({ everyone: all }) => { everyone = all.map((one) => ({ value: one.id, label: nameOf(one), art: one.avatar ?? undefined })); }, () => { /* Then it is whoever is known here. */ })));
  $effect(() => { const unknown = skips.titles.filter((id) => !untrack(() => titles[id])); untrack(() => { for (const id of unknown) void get<{ item: ShelfItem }>(`media/${id}`).then(({ item }) => keep([item]), () => { /* It is no longer there, and says so. */ }); }); });
  /** What was chosen and is no longer there can still be let go. */
  const withChosen = (all: Choice[], chosen: string[], gone: string) => [...all, ...chosen.filter((id) => !all.some(({ value }) => value === id)).map((value) => ({ value, label: gone }))];
  const people = $derived(withChosen(everyone ?? standing.map(({ id, name, avatar }) => ({ value: id, label: name, art: avatar ?? undefined })), skips.people, 'No longer here'));
  const shown = $derived(withChosen([...new Set([...skips.titles, ...found])].flatMap((id) => titles[id] ?? []), skips.titles, 'No longer here'));
  const seek = async (text: string) => {
    if (busy || !text.trim() || text.trim() === looked) return;
    busy = true; looked = text.trim();
    try { const { items } = await get<{ items: ShelfItem[] }>(`search?${new URLSearchParams({ q: looked, scope: 'library' })}`), fit = items.filter(({ kind }) => kind === 'movie' || kind === 'show').slice(0, 8); keep(fit); found = fit.map(({ id }) => id); } catch { found = []; } finally { busy = false; }
  };
</script>

{#snippet search()}<Cell icon="search" label="Find" {busy}><Field placeholder="A title" length={200} state={looked && !busy && !found.length ? 'info' : undefined} message="Nothing in the library by that name" ondone={(text) => void seek(text)} /></Cell>{/snippet}

<Cells title="Leave out">
  <Picker icon="friends" label="People" empty="Nobody" options={people} bind:value={() => skips.people, (to) => onset({ ...skips, people: to as string[] })} />
  <Picker icon="film" label="Titles" empty="None" options={shown} more={search} bind:value={() => skips.titles, (to) => onset({ ...skips, titles: to as string[] })} />
</Cells>
