<!-- The library's one grid: all of something, in groups that each begin with their letter, their year or their length, or as someone put them. Everything in it says its name and nothing stands over it. What it is sorted and filtered by is set in the search, which says it. -->
<script lang="ts" generics="Item extends ShelfItem, All extends Known">
  import { page } from '$app/state';
  import { Empty, Lazy, Letters, Section, Waiting } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known as Knows } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import { whileEmpty } from '../empty.svelte';
  import type { Setting } from '../narrow';
  import { narrows } from '../narrows.svelte';
  import { plays } from '../plays.svelte';
  import type { Shown } from '../titles';
  import Group from './Group.svelte';
  import NoneLike from './NoneLike.svelte';
  import { marksOf } from './sentence';
  import type { Known, Shelf } from './shelf.svelte';
  let { shelf, name, settings, all = `Show all ${name.toLowerCase()}`, known, as, wide, draws = true, none, onclear }: {
    shelf: Shelf<Item, All>;
    /** What it is, for a screen reader. */
    name: string;
    /** What there is to set. */
    settings: Setting[];
    /** What brings all of them back. */
    all?: string;
    known?: Knows;
    /** What a card says, see `Group`. */
    as?: (item: Item, id: string) => Shown;
    /** Every card is its wide picture, whatever it is. */
    wide?: boolean;
    /** One of them can be picked blindly. */
    draws?: boolean;
    /** What it says when there is nothing to choose from at all, where the page has nothing else for that. */
    none?: string;
    /** Hears that everything goes back to how it comes, for what is set outside the shelf. */
    onclear?: () => void;
  } = $props();
  let list = $state<ReturnType<typeof Lazy>>(), at = $state<string>();
  whileEmpty(() => !shelf.now && !shelf.failed);
  const can = $derived(canOf(page.data)), lots = $derived(shelf.lots), music = $derived(shelf.kind === 'music');
  /** Picking a book or a game blindly is no way to begin one. */
  const able = $derived(draws && can.play ? shelf.found.filter(({ here, kind = shelf.kind }) => here !== false && (music || kind === 'movie' || kind === 'show')) : []);
  const any = () => { const one = able[Math.floor(Math.random() * able.length)]; if (one) void (music ? plays.music({ kind: shelf.source.part ?? 'album', workId: one.id }) : plays.media(one.work ?? one.id)); };
  const clear = () => { shelf.say(shelf.begins); onclear?.(); };
  narrows(() => (shelf.all ? { settings, clear, any: able.length ? any : undefined } : undefined));
</script>

{#snippet waiting()}<Waiting shape={music ? 'square' : 'poster'} caption />{/snippet}
{#snippet away()}<Trouble onretry={() => void shelf.load()} />{/snippet}
{#snippet nothing()}{#if none && shelf.none}<Empty sky="clear" title={none} />{:else}<NoneLike {all} onclear={() => shelf.say({ ...shelf.begins, which: shelf.said.which, order: shelf.said.order })} />{/if}{/snippet}

<Section title={name} alone list="whole" shown={shelf.as} instead={shelf.failed && !shelf.now ? away : !shelf.now ? waiting : lots.length ? undefined : nothing}>
  <Letters label="Go to" marks={marksOf(lots, shelf.said.order)} {at} onto={(key) => list?.show(key)}>
    <Lazy bind:this={list} label={name} gap="section" items={lots} key={({ key }) => key} heights={shelf.heights} onat={(key) => (at = key)}>{#snippet children(lot)}
      <Group {shelf} {lot} {known} {as} {wide} />
    {/snippet}</Lazy>
  </Letters>
</Section>
