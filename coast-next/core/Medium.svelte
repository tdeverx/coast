<!-- The rows of one type: what someone is in the middle of on top, then rows of it for as long as they scroll. Music has no top, as nothing of it is half done. -->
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
  import { usePlays } from './plays.svelte';
  import Work from './Work.svelte';
  import type { Snippet } from 'svelte';
  let { kind, segments }: { kind: Exclude<Type, ''>; segments: Snippet } = $props();
  const core = useCore(), plays = usePlays();
  const watched = $derived(kind === 'movie' || kind === 'show');
  const titles = $derived<Featured[]>(kind === 'movie' || kind === 'show' ? inPart('continue', kind).slice(0, 4).map(({ title, left }) => heroOf({ ...title, large: title.large ?? pool.wideOf(title) }, { note: `${left} minutes left` })) : kind === 'album' ? [] : going[kind].continue.slice(0, 4).map(({ id }) => (kind === 'book' ? bookHero(bookOf(id)) : kind === 'comic' ? runHero(runOf(id)) : gameHero(gameOf(id)))));
  const part = $derived(core.partNow as 'continue' | 'later' | 'favourites');
</script>

{#snippet actions({ id }: Featured)}{@const open = () => (watched ? core.open(id) : core.openWork(kind as Kind, id))}
  {#if watched}<Button material="clear" icon="play" label="Resume" onclick={() => {}} />
  {:else if kind === 'game'}<Button material="clear" icon="gamepad" label="Play on Steam" onclick={() => {}} />
  {:else}<Button material="clear" icon="book" label="Read on" onclick={open} />{#if kind === 'book'}<Button bare material="none" icon="headphones" label="Listen on" onclick={() => { const book = bookOf(id); plays.listen(book, 0, true); }} />{/if}{/if}
  <Button bare material="none" icon="info" label="Learn more" onclick={open} />
{/snippet}
{#snippet hero()}<Hero {titles} covered={plays.playback.whole} {actions} />{/snippet}

<Page hero={titles.length ? hero : undefined}>
  {#if kind !== 'album'}<Section title="Progress" href={`#library-${idOf({ part: kind, from: core.partNow })}`} end={segments} shown={core.partNow}>{#if watched}{#each inPart(core.partNow, kind as Of).slice(0, 12) as one (one.title.id)}<One {one} />{/each}{:else}{#each going[kind as 'book'][part] as work (work.id)}<Work {work} />{/each}{/if}</Section>{/if}
  <More {kind} />
</Page>
