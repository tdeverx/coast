<!-- The rows of one type. Of the library: what someone is in the middle of on top, then what is in it. To discover: what is not in it, with the first few on top. Then rows for as long as they scroll. -->
<script lang="ts">
  import { Button, Hero, Page, Section, type Featured } from '../../coastal';
  import { useCore } from './core.svelte';
  import { bookHero, gameHero, runHero } from './heroes';
  import { heroOf } from '../search/brain/library';
  import * as pool from '../row-styles/pool';
  import { inPart, type Of } from '../see-all/data';
  import One from '../see-all/One.svelte';
  import { idOf, type Type } from './library';
  import { bookOf, gameOf, going, runOf, type Kind } from './media';
  import More from './More.svelte';
  import { freshOf } from './rows';
  import Row from '../row-styles/Row.svelte';
  import { usePlays } from './plays.svelte';
  import Work from './Work.svelte';
  import type { Snippet } from 'svelte';
  let { kind, discover = false, segments }: { kind: Exclude<Type, ''>; /** What is not in the library. */ discover?: boolean; segments: Snippet } = $props();
  const core = useCore(), plays = usePlays();
  const watched = $derived(kind === 'movie' || kind === 'show');
  const large = (title: (typeof pool.screen)[number]) => ({ ...title, large: title.large ?? pool.wideOf(title) });
  const titles = $derived<Featured[]>(kind === 'movie' || kind === 'show' ? discover ? freshOf(kind).slice(0, 4).map((title) => heroOf(large(title))) : inPart('continue', kind).slice(0, 4).map(({ title, left }) => heroOf(large(title), { note: `${left} minutes left` })) : kind === 'album' || discover ? [] : going[kind].continue.slice(0, 4).map(({ id }) => (kind === 'book' ? bookHero(bookOf(id)) : kind === 'comic' ? runHero(runOf(id)) : gameHero(gameOf(id)))));
  const part = $derived(core.partNow as 'continue' | 'later' | 'favourites');
</script>

{#snippet actions({ id }: Featured)}{@const open = () => (watched ? core.open(id) : core.openWork(kind as Kind, id))}
  {#if discover}<Button material="clear" icon="info" label="Learn more" onclick={open} />
  {:else if watched}<Button material="clear" icon="play" label="Resume" onclick={() => {}} />
  {:else if kind === 'game'}<Button material="clear" icon="gamepad" label="Play on Steam" onclick={() => {}} />
  {:else}<Button material="clear" icon="book" label="Read on" onclick={open} />{#if kind === 'book'}<Button bare material="none" icon="headphones" label="Listen on" onclick={() => { const book = bookOf(id); plays.listen(book, 0, true); }} />{/if}{/if}
  {#if !discover}<Button bare material="none" icon="info" label="Learn more" onclick={open} />{/if}
{/snippet}
{#snippet hero()}<Hero {titles} covered={plays.playback.whole} {actions} />{/snippet}

<Page hero={titles.length ? hero : undefined}>
  {#if kind !== 'album' && !discover}<Section title="Progress" href={`#library-${idOf({ part: kind, from: core.partNow })}`} end={segments} shown={core.partNow}>{#if watched}{#each inPart(core.partNow, kind as Of).slice(0, 12) as one (one.title.id)}<One {one} />{/each}{:else}{#each going[kind as 'book'][part] as work (work.id)}<Work {work} />{/each}{/if}</Section>{/if}
  {#if discover && kind === 'movie'}<Row of="numbers" look="top" on="for-you" /><Row of="networks" look="studios" on="for-you" />{:else if discover && kind === 'show'}<Row of="networks" look="networks" on="for-you" />{/if}
  <More {kind} focus={discover ? 'discover' : 'library'} />
</Page>
