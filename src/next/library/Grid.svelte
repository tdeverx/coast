<!-- All of something, in groups that each begin with their letter, their year or their length, or as someone put them. Which of them is set beside the menu, and the title says it. -->
<script lang="ts" generics="Item extends ShelfItem, All extends Known">
  import { page } from '$app/state';
  import { Button, Empty, Lazy, Letters, Section, Stack, Text, Waiting } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known as Knows } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { wordsOf, type Setting } from '../narrow';
  import { narrows } from '../narrows.svelte';
  import { plays } from '../plays.svelte';
  import Group from './Group.svelte';
  import NoneLike from './NoneLike.svelte';
  import { marksOf } from './sentence';
  import type { Known, Shelf } from './shelf.svelte';
  let { shelf, name, named = false, settings, all = `Show all ${name.toLowerCase()}`, known }: {
    shelf: Shelf<Item, All>;
    name: string;
    /** The title keeps its name, also with something set. For what no other place on the screen says. */
    named?: boolean;
    /** What there is to set. */
    settings: Setting[];
    /** What brings all of them back. */
    all?: string;
    known?: Knows;
  } = $props();
  narrows(() => (shelf.all ? { settings, clear: () => shelf.say(shelf.begins) } : undefined));
  const words = $derived(wordsOf(settings)), title = $derived(!words ? name : named ? `${name}, ${words}` : words.charAt(0).toUpperCase() + words.slice(1));
  let list = $state<ReturnType<typeof Lazy>>(), at = $state<string>();
  const can = $derived(canOf(page.data)), lots = $derived(shelf.lots), able = $derived(shelf.found.filter(({ here }) => here !== false));
  /** Picking a book or a game blindly is no way to begin one. */
  const draws = $derived(shelf.kind === 'music' || shelf.kind === 'movie' || shelf.kind === 'show');
  const any = () => { const one = able[Math.floor(Math.random() * able.length)]; if (one) void (shelf.kind === 'music' ? plays.music({ kind: 'album', workId: one.id }) : plays.media(one.work ?? one.id)); };
</script>

{#snippet waiting()}<Waiting shape={shelf.kind === 'music' ? 'square' : 'poster'} caption />{/snippet}
{#snippet away()}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void shelf.load()} /></Empty>{/snippet}
{#snippet end()}<Stack across><Text quiet counts>{shelf.found.length}</Text>{#if draws && can.play && able.length}<Button bare icon="shuffle" label="Play any of these" onclick={any} />{/if}</Stack>{/snippet}
{#snippet nothing()}<NoneLike {all} onclear={() => shelf.say({ ...shelf.begins, order: shelf.said.order })} />{/snippet}

<Section {title} end={shelf.all ? end : undefined} list="whole" shown={shelf.as} instead={shelf.failed && !shelf.all ? away : !shelf.all ? waiting : lots.length ? undefined : nothing}>
  <Letters label="Go to" marks={marksOf(lots, shelf.said.order)} {at} onto={(key) => list?.show(key)}>
    <Lazy bind:this={list} label={name} gap="section" items={lots} key={({ key }) => key} heights={shelf.heights} onat={(key) => (at = key)}>{#snippet children(lot)}
      <Group {shelf} {lot} {known} />
    {/snippet}</Lazy>
  </Letters>
</Section>
