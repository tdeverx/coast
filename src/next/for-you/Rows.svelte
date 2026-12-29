<!-- The rows of a page, all of them or a few, for everything or one kind. For You and every other page of rows is made of this. What stands above them, and what someone can set, is the page's. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Lazy, Section, Waiting } from 'coastal';
  import type { Known } from '../card/known.svelte';
  import NoneLike from '../library/NoneLike.svelte';
  import { isOf } from '../narrow';
  import { taste } from '../taste/taste.svelte';
  import type { Shown } from '../titles';
  import { ENOUGH } from './cards';
  import Own from './Own.svelte';
  import type { Fixed, Kind } from './spread';
  import type { Item, Line, Visit } from './visit.svelte';
  let { visit, known, name = 'Rows', set, first, has = () => false }: {
    visit: Visit;
    known?: Known;
    /** What the page is called. It stands there when nothing fits what is set. */
    name?: string;
    /** What someone set on this page: which kind, which titles, and how to take it off. */
    set?: { kind: Kind | ''; keeps: (title: Shown) => boolean; clear?: () => void };
    /** Draws the rows that belong to For You alone, and says which of them have something. */
    first?: Snippet<[Fixed]>; has?: (one: Fixed) => boolean;
  } = $props();
  const kind = $derived(set?.kind ?? ''), only = $derived(visit.about.kind), but = $derived(visit.about.but);
  /** On a page about one kind the other does not show in a row that has both. */
  const keeps = $derived(set?.keeps ?? (only ? (title: Shown) => isOf(title.kind, only) && title.id !== but : undefined));
  /** Piles, a guide and what goes across the page are not about single titles, so with something set they are not there. */
  const holds = ({ all, own }: Line) => own.row === 'albums' ? !!all && (kind || only) === 'album' : !!all && !all.piles && !all.channels && own.row !== 'collection' && !(kind && own.row === 'mixed') && all.cards.filter(({ title }) => keeps!(title)).length >= Math.min(ENOUGH, all.cards.length || ENOUGH);
  /** A row with nothing in it is not there. */
  const rows = $derived(visit.items.filter(({ one, line }: Item) => (line ? !keeps || holds(line) : has(one))));
  /** by hand: how many rows without anything that fits it goes on past before that is all */
  const FAR = 24;
  $effect(() => { const now = kind; untrack(() => visit.only(now)); });
  $effect(() => { const now = taste.revision; untrack(() => void visit.taste(now)); });
  $effect(() => () => { visit.left = Date.now(); });
  let grown = $state(0);
  const many = $derived(rows.length), far = $derived(!!keeps && visit.items.length - grown >= FAR);
  $effect(() => { void many; void keeps; untrack(() => { grown = visit.items.length; }); });
  /** All of it was gone through and nothing fits. */
  const unlike = $derived(!!set?.clear && visit.planned && !rows.length && !visit.coming && (visit.over || far));
</script>

{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet nothing()}<NoneLike onclear={set!.clear!} />{/snippet}

<Lazy label="Rows" gap="section" items={rows} key={({ key }) => key} kind={({ one }) => one.row} heights={visit.heights} onend={() => { if (!far) void visit.more(); }}>{#snippet children({ one, line })}
  {#if line}<Own {line} {known} {keeps} onretry={() => void visit.retry(line)} />{:else}{@render first?.(one)}{/if}
{/snippet}</Lazy>
{#if unlike}<Section title={name} instead={nothing}>{#snippet children()}{/snippet}</Section>{/if}
{#if visit.coming && !visit.over && !visit.about.many}<Section title="More" instead={waiting}>{#snippet children()}{/snippet}</Section>{/if}
