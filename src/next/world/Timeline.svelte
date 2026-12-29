<!-- One line through the world. Above you is what you have seen, you stand in the middle of it, and below you is what is ahead. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Hero, Page, Stack, Stop, Stops, Text, screen } from 'coastal';
  import type { WorldTitle } from '#lib/worlds/model.js';
  import Actions from './Actions.svelte';
  import Ahead from './Ahead.svelte';
  import { yearOf } from './lines';
  import { featuredOf } from './shown';
  import Titled from './Titled.svelte';
  import type { Trip } from './trip.svelte';
  import type { Verse } from './verse.svelte';
  import { many } from '../when';
  let { verse, trip }: { verse: Verse; trip: Trip } = $props();
  type Stretch = { id: string; kind: 'part' | 'here' | 'ahead' | 'joins'; name?: string; line?: string; when?: string; list: WorldTitle[]; colour?: string; passed: boolean };
  const at = $derived(verse.at(verse.next));
  const stretches = $derived.by(() => {
    const all: Stretch[] = [];
    for (const part of verse.parts) {
      const past = part.list.filter((one) => verse.at(one) < at), ahead = part.list.filter((one) => verse.at(one) >= at), seen = verse.seen(part.list), count = part.list.length;
      if (past.length || ahead[0] !== verse.next) all.push({ id: part.id, kind: 'part', name: part.name, line: seen === count ? 'All seen' : seen ? `${seen} of ${count} seen` : many(count, 'title'), when: yearOf(part.list[0]!), list: past, passed: past.length > 0 });
      for (const title of ahead) {
        for (const { id, name, strand, list } of verse.joins(title)) all.push({ id: `${title.key} ${id}`, kind: 'joins', name, list, colour: verse.rails.find((rail) => rail.id === strand)?.colour ?? 'var(--ink)', passed: false });
        all.push({ id: title.key, kind: title === verse.next ? 'here' : 'ahead', list: [title], passed: false });
      }
    }
    return all;
  });
  const then = (title: WorldTitle) => { const next = verse.after(title); return next && `Then ${next.name}`; };
</script>

{#snippet actions()}<Actions title={verse.next} />{/snippet}

<Page>{#key verse.choice.value}<Stops bind:this={trip.line} label={`${verse.u.name}, from start to end`} at={verse.next.key} bind:away={trip.away} bind:look={trip.look}>
  {#each stretches as { id, kind, name, line, when, list, colour, passed } (id)}
    {@const title = list[0]}
    {#if kind === 'part'}<Stop {id} says={when} {passed} {...passed ? verse.long(list) : {}} by="top" close={!passed}><Stack><Stack gap="tight"><Text as="h2" role="title">{name}</Text><Text quiet>{line}</Text></Stack>{#if passed}<Stack across="wrap" gap="nest">{#each list as one (one.key)}<Titled title={one} small aside={!one.seen} />{/each}</Stack>{/if}</Stack></Stop>
    {:else if title && kind === 'here'}<Stop {id} full from={verse.place}><Hero place="across" titles={[featuredOf(title, { path: verse.over ? 'All seen' : 'You are here', note: then(title) })]} {actions} onopen={title.item ? () => void goto(`/media/${title.item!.id}`) : undefined} /></Stop>
    {:else if kind === 'joins'}<Stop {id} joins={colour} by="top" close><Stack gap="nest"><Text>{name}</Text><Stack across="wrap" gap="nest">{#each list.slice(screen.phone ? -3 : -8) as one (one.key)}<Titled title={one} small />{/each}</Stack></Stack></Stop>
    {:else if title}<Stop {id} says={yearOf(title)} {...verse.long(list)}><Ahead {title} today={verse.today} /></Stop>{/if}
  {/each}
</Stops>{/key}</Page>
