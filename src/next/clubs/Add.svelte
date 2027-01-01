<!-- Something for a club: all of a new one, or only a title to suggest or to begin. What was kept for later stands here, and the search over it finds the rest. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Card, Cell, Cells, Crowd, Empty, Field, Section, Stack, Waiting } from 'coastal';
  import { most, type ClubTile } from '#lib/clubs/model.js';
  import { heard } from '#lib/planning/parties.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Hub } from '../hub/hub.svelte';
  import { shownOf } from '../titles';
  import Trouble from '../Trouble.svelte';
  import type { Adding } from './adding.svelte';
  import { workOf } from './far';
  import Near from './Near.svelte';
  import { Picks } from './picks.svelte';
  let { hub, adding, club }: { hub: Hub; adding: Adding; club?: ClubTile } = $props();
  const picks = $derived(new Picks(hub.clubs, adding)), fresh = $derived(adding.as === 'new');
  $effect(() => { const gone = new AbortController(); void adding.keeps(gone.signal); return () => gone.abort(); });
  // Opened from Friends, its page may not be read yet, and that is what says what is suggested.
  const of = $derived(club?.id);
  $effect(() => { if (of) untrack(() => { if (!hub.clubs.page(of)) void hub.clubs.look(of).catch(() => {}); }); });
  const people = $derived([...hub.friends.accounts, ...adding.near.filter(({ id }) => !hub.friends.accounts.some((one) => one.id === id)).map(({ id, username, avatar }) => ({ id, name: username, art: avatar ?? undefined }))].map(({ id, name, art }) => { const comes = adding.who.includes(id); return { name, art, near: comes ? 1 : 0, sign: comes ? '👋' : undefined, open: () => adding.brings(id) }; }));
  let near = $state<Near>();
  /** What was searched for stays in sight, also when it was not kept. */
  const all = $derived([...adding.titles.filter((one) => !adding.kept?.some((two) => workOf(two) === workOf(one))), ...(adding.kept ?? [])]);
  /** In one that is there nothing is being picked, so it only says what became of it. */
  const became = (title: ShelfItem) => (fresh ? undefined : picks.on(title) ? { id: 'is', label: 'You are on it', icon: 'check' as const } : adding.as === 'suggest' && picks.idea(title) ? { id: 'is', label: picks.has(title) ? 'Your vote' : 'Suggested', icon: 'thumbsUp' as const } : undefined);
</script>

{#snippet card(title: ShelfItem)}
  {@const shown = shownOf(title)}{@const is = became(title)}
  <Card name={shown.name} caption shape={heard(title) ? 'square' : 'poster'} art={shown.talls} picked={fresh && adding.titles.length ? picks.has(title) : undefined} badges={is ? [is] : []} corners={{ 'top-left': ['is'] }} onclick={() => picks.pick(title)} />
{/snippet}
{#snippet nothing()}{#if adding.lost}<Trouble what="What you kept" onretry={() => void adding.keeps()} />{:else}<Empty icon="bookmark" title="Nothing kept for later" line="Search for something instead." />{/if}{/snippet}
{#snippet comes()}<Waiting as="tiles" many={2} />{/snippet}

<Stack>
  {#if fresh}
    <Cells><Cell icon="uppercase" label="Name"><Field label="What the club is called" placeholder="Optional" length={most.name} bind:value={adding.name} /></Cell></Cells>
    {#if people.length}<Crowd label="Who is in it" {people} />
      <Stack onsend={() => void near?.ask()}><Cells label="Who else is in it"><Near {hub} bind:this={near} onfound={adding.meets} /></Cells></Stack>
    {:else if hub.friends.ready}<Empty icon="friends" title="Nobody to ask yet" line="A club is for friends. Add one first." />
    {:else}<Waiting as="tiles" many={3} />{/if}
  {:else if adding.as === 'suggest'}
    <Cells><Cell icon="chat" label="Why"><Field label="Why this one" placeholder="Optional" length={most.why} bind:value={adding.why} /></Cell></Cells>
  {/if}
</Stack>
<Section title={fresh ? 'You begin with' : 'Kept for later'} list="cards" size="large" instead={all.length ? undefined : adding.kept || adding.lost ? nothing : comes}>{#each all as title (title.id)}{@render card(title)}{/each}</Section>
