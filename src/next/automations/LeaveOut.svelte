<!-- Who and what an automation leaves alone. A title is looked up in the library. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Field, Picker } from 'coastal';
  import { api } from '#lib/ui/client.js';
  import type { Skips } from '#lib/automations/ready.js';
  import type { Everything } from '../people/access';
  import { nameOf } from '../people/access';
  import { Finding, withChosen } from '../finding.svelte';
  import type { Stands } from './words';
  let { skips, standing, onset }: {
    skips: Skips;
    /** Whoever is known here already, for an admin who does not get to People. */
    standing: Stands[];
    onset: (skips: Skips) => void;
  } = $props();
  let everyone = $state.raw<{ value: string; label: string; art?: string }[]>();
  const titles = new Finding();
  $effect(() => untrack(() => void api<Everything>('admin/people', undefined, 'GET').then(({ everyone: all }) => { everyone = all.map((one) => ({ value: one.id, label: nameOf(one), art: one.avatar ?? undefined })); }, () => { /* Then it is whoever is known here. */ })));
  $effect(() => titles.know(skips.titles));
  const people = $derived(withChosen(everyone ?? standing.map(({ id, name, avatar }) => ({ value: id, label: name, art: avatar ?? undefined })), skips.people));
</script>

{#snippet search()}<Cell icon="search" label="Find" busy={titles.busy}><Field placeholder="A title" length={200} state={titles.none ? 'info' : undefined} message="Nothing in the library by that name" ondone={(text) => void titles.seek(text)} /></Cell>{/snippet}

<Cells title="Leave out">
  <Picker icon="friends" label="People" empty="Nobody" options={people} bind:value={() => skips.people, (to) => onset({ ...skips, people: to as string[] })} />
  <Picker icon="film" label="Titles" empty="None" options={titles.options(skips.titles)} more={search} bind:value={() => skips.titles, (to) => onset({ ...skips, titles: to as string[] })} />
</Cells>
