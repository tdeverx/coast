<!-- All of something: a sentence that says which of them, and those in groups that each begin with their letter, their year or their length, or as someone put them. -->
<script module lang="ts">
  import type { Choice, Said } from './sentence';
  /** Words, or what can be chosen in their place. */
  export type Part = string | { [Key in keyof Said]: { key: Key; choices: Choice<Said[Key]>[] } }[keyof Said];
</script>
<script lang="ts" generics="Item extends ShelfItem, All extends Known">
  import { page } from '$app/state';
  import { Button, Cell, Empty, Lazy, Letters, Section, Stack, Text, Waiting } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known as Knows } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { plays } from '../plays.svelte';
  import Group from './Group.svelte';
  import { plain } from './sentence';
  import type { Known, Shelf } from './shelf.svelte';
  let { shelf, name, sentence, all = `Show all ${name.toLowerCase()}`, known }: {
    shelf: Shelf<Item, All>;
    name: string;
    sentence: Part[];
    /** What brings all of them back. */
    all?: string;
    known?: Knows;
  } = $props();
  let list = $state<ReturnType<typeof Lazy>>();
  const can = $derived(canOf(page.data)), lots = $derived(shelf.lots), able = $derived(shelf.found.filter(({ here }) => here !== false));
  const any = () => { const one = able[Math.floor(Math.random() * able.length)]; if (one) void plays.media(one.work ?? one.id); };
</script>

{#snippet waiting()}<Waiting />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} /></Empty>{/snippet}
{#snippet says()}{#each sentence as part, i (i)}{#if typeof part === 'string'}<Text role="title">{part}</Text>{:else}{@const { key, choices } = part}{#snippet options()}{#each choices as { value, label } (value)}<Cell {label} pressed={shelf.said[key] === value} onclick={() => shelf.say({ [key]: value })} />{/each}{/snippet}<Button label={choices.find(({ value }) => value === shelf.said[key])?.label ?? shelf.said[key]} menu={options} />{/if}{/each}{/snippet}
{#snippet end()}<Stack across><Text quiet counts>{shelf.found.length}</Text>{#if can.play && able.length}<Button bare icon="shuffle" label="Play any of these" onclick={any} />{/if}</Stack>{/snippet}
{#snippet nothing()}<Empty caption sky="clear" title="Nothing like that" line="Take one of them off and there is more."><Button material="clear" label={all} onclick={() => shelf.say({ ...plain, order: shelf.said.order })} /></Empty>{/snippet}

<Section title={name} says={shelf.all ? says : undefined} end={shelf.all ? end : undefined} list="whole" shown={shelf.as} instead={shelf.failed && !shelf.all ? away : !shelf.all ? waiting : lots.length ? undefined : nothing}>
  <Letters label="Go to" marks={lots.map(({ key, short }) => ({ id: key, says: short }))} onto={(key) => list?.show(key)}>
    <Lazy bind:this={list} label={name} gap="section" items={lots} key={({ key }) => key} heights={shelf.heights}>{#snippet children(lot)}
      <Group {shelf} {lot} {known} />
    {/snippet}</Lazy>
  </Letters>
</Section>
