<!-- The timeline with every part of the world on a line of its own down the side. Where two of them meet, one line runs into the other. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Hero, Page, Stack, Stop, Stops, Text, screen } from 'coastal';
  import type { WorldTitle } from '#lib/worlds/model.js';
  import Actions from './Actions.svelte';
  import Ahead from './Ahead.svelte';
  import { yearOf } from './lines';
  import { rowsOf } from './rows';
  import { featuredOf } from './shown';
  import Titled from './Titled.svelte';
  import type { Trip } from './trip.svelte';
  import type { Verse } from './verse.svelte';
  import { many } from '../when';
  let { verse, trip }: { verse: Verse; trip: Trip } = $props();
  const rows = $derived(rowsOf({ list: verse.choice.list, line: verse.line, parts: verse.parts, next: verse.next, name: (strand) => (verse.main.length === 1 && verse.main[0]!.id === strand ? undefined : verse.strand(strand)?.name) }));
  const said = (list: readonly WorldTitle[]) => { const seen = verse.seen(list); return seen && seen === list.length ? 'All seen' : seen ? `${seen} of ${list.length} seen` : many(list.length, 'title'); };
  const then = (title: WorldTitle) => { const next = verse.after(title); return next && `Then ${next.name}`; };
</script>

{#snippet actions()}<Actions title={verse.next} />{/snippet}

<Page>{#key verse.choice.value}<Stops bind:this={trip.line} label={`${verse.u.name}, from start to end`} at={verse.next.key} rails={verse.rails} bind:away={trip.away} bind:look={trip.look}>
  {#each rows as { id, kind, name, list, strand, own, passed } (id)}
    {@const title = list[0]!}
    {#if kind === 'part'}<Stop {id} {passed} by="top" close><Stack gap="tight"><Text as="h2" role="title">{name}</Text><Text quiet>{said(list)}</Text></Stack></Stop>
    {:else if kind === 'row'}<Stop {id} says={yearOf(title)} {passed} rail={strand} meets={verse.meets(list)} {...own ? verse.long(list) : {}} by={name ? 'top' : 'middle'}><Stack gap="nest">{#if name}<Text>{name}</Text>{/if}<Stack across="wrap" gap="nest">{#each list as one (one.key)}<Titled title={one} small aside={!one.seen} />{/each}</Stack></Stack></Stop>
    {:else if kind === 'here'}<Stop {id} full rail={strand} meets={verse.meets(list)} from={verse.place}><Hero place="across" titles={[featuredOf(title, { path: verse.over ? 'All seen' : 'You are here', note: then(title) })]} {actions} onopen={title.item ? () => void goto(`/media/${title.item!.id}`) : undefined} /></Stop>
    {:else}<Stop {id} says={yearOf(title)} rail={strand} meets={verse.meets(list)} {...own ? verse.long(list) : {}}><Ahead {title} today={verse.today} words={!screen.phone} /></Stop>{/if}
  {/each}
</Stops>{/key}</Page>
