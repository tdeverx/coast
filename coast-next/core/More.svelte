<!-- Rows for as long as someone scrolls: of everything, or of one kind. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Card, Cutout, Deck, Heads, Lazy, Section, Text } from '../../coastal';
  import Title from '../card/Title.svelte';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { nextRow, type Any, type Focus, type Spec } from './rows';
  import type { PageId } from './pages';
  import Work from './Work.svelte';
  let { kind, focus = 'library' }: { kind: Any; focus?: Focus } = $props();
  const core = useCore();
  let rows = $state.raw<Spec[]>([]);
  const more = () => { const next = nextRow(kind, rows, focus); if (next) rows = [...rows, next]; };
  $effect.pre(() => { void kind; void focus; untrack(() => { rows = []; for (let i = 0; i < 4; i++) more(); }); }); // by hand: as many as fill the first screen
  const go = (page: string, id: string) => core.go({ page: page as PageId, id });
</script>

{#snippet row(one: Spec)}
  {#snippet says()}{#if one.faces}<Heads faces={one.faces} />{/if}{#if one.before}<Text role="title">{one.before}</Text>{/if}{#if one.to && one.art}<Cutout text={one.to.page === 'title' ? pool.one(one.to.about).name : one.name} art={one.art} onclick={() => go(one.to!.page, one.to!.about)} />{:else}<Text role="title">{one.name}</Text>{/if}{/snippet}
  <Section title={one.name} says={one.to || one.faces ? says : undefined} size={one.as === 'large' ? 'large' : 'normal'} foot={one.as === 'decks' || one.as === 'records'} steps>
    {#if one.as === 'people'}{#each one.decks! as { id, name, line, arts, page } (id)}<Card shape="circle" caption {name} {line} art={arts[0]} onclick={() => go(page, id)} />{/each}
    {:else if one.decks}{#each one.decks as { id, name, line, arts, page } (id)}<Deck as={one.as === 'records' ? 'record' : 'pile'} {name} {line} {arts} onclick={() => go(page, id)} />{/each}
    {:else}{#each one.cards! as card ('work' in card ? card.work.id : card.title.id)}{#if 'work' in card}<Work work={card.work} />{:else}<Title title={pool.card(card.title, pool.factsOf(card.title))} kind={card.title.kind === 'show' ? 'series' : 'film'} large={one.as === 'large'} caption />{/if}{/each}{/if}
  </Section>
{/snippet}

{#key kind}<Lazy label="Rows" gap="section" items={rows} key={({ key }) => key} kind={({ as }) => as} onend={more}>{#snippet children(one)}{@render row(one)}{/snippet}</Lazy>{/key}
