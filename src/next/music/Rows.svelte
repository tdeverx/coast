<!-- What stands above all your albums: what you had on this week, who you play, and what has one song only. Each is only there with something in it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { Card, Deck, Section } from 'coastal';
  import type { MusicRows } from '#lib/music/pages.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { Asked } from '../makers/asked.svelte';
  import { shownOf } from '../titles';
  let { known, revision }: { known?: Known; /** Changes when what you listened to has. */ revision: string } = $props();
  const asked = new Asked<MusicRows>('music/rows');
  $effect(() => { void revision; untrack(() => void asked.load(asked.stage === 'ready')); return asked.stop; });
  const { repeat, artists, singles } = $derived(asked.answer ?? { repeat: [], artists: [], singles: [] });
  $effect(() => known?.show(singles.map(({ id }) => id)));
</script>

{#if repeat.length}<Section title="On repeat this week" foot steps>{#each repeat as item (item.id)}{@const one = shownOf(item)}<Deck as="record" name={one.name} line={one.line} arts={one.talls.slice(0, 1)} onclick={() => void goto(one.href)} />{/each}</Section>{/if}
{#if artists.length}<Section title="Who you play" steps>{#each artists as item (item.id)}{@const one = shownOf(item)}<Card shape="circle" caption icon="user" name={one.name} art={one.talls} href={one.href} />{/each}</Section>{/if}
{#if singles.length}<Section title="One song only" steps>{#each singles as item (item.id)}<Title title={shownOf(item)} {known} />{/each}</Section>{/if}
