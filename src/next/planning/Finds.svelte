<!-- Coast's own search in the sidebar, for what everyone could watch, hear or read together. A press puts it on or takes it off, and it stays open for the next one. -->
<script lang="ts">
  import { Button, Card, Empty, Search, Tiles, lasts, type TileContent } from 'coastal';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import { heard, minutesOf } from '#lib/planning/parties.js';
  import { iconOf } from '../pictures';
  import { typed } from '../typed';
  import { about, titleOf } from '../search/found';
  import { shownOf } from '../titles';
  import type { Draft } from './draft.svelte';
  import { spoken } from './moments';
  import type { Planning } from './planning.svelte';
  let { draft, planning }: { draft: Draft; planning: Planning } = $props();
  type Found = TileContent & { title: ShelfItem };
  let query = $state(''), at = $state(0), said = $state<string>(), input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  const words = $derived(query.trim()), who = $derived(draft.who.join()), has = ({ id }: ShelfItem) => draft.titles.some((one) => one.id === id);
  $effect(() => {
    const asked = words, people = who, gone = new AbortController();
    if (!asked) { planning.found = undefined; return; }
    const wait = setTimeout(() => void planning.look(people ? people.split(',') : [], asked, gone.signal), typed);
    return () => { clearTimeout(wait); gone.abort(); };
  });
  /** The best answer is the large one, as in the search of the pages. */
  const found = $derived((planning.found?.titles ?? []).map((title, i): Found => {
    const { name, tall, wide } = shownOf(title, true), all = { title, id: `find-${title.id}`, label: name, line: [about(titleOf(title)), title.kind === 'movie' && spoken(minutesOf(title))].filter(Boolean).join(', '), icon: iconOf(title.kind) };
    return i ? { ...all, fit: 'row', art: tall || undefined, shape: heard(title) ? 'square' : 'poster' } : { ...all, fit: 'banner', art: wide || tall || undefined, shape: 'behind' };
  }));
  $effect(() => { if (draft.finding) input?.focus(); });
  const close = () => { draft.finding = false; query = ''; input?.blur(); };
  let clock: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(clock));
  const pick = ({ title, label }: Found) => {
    draft.shows(title); said = has(title) ? `${label} is on` : `${label} is off`; query = ''; at = 0; input?.focus();
    clearTimeout(clock); clock = setTimeout(() => { said = undefined; }, lasts.brief * 1000);
  };
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by) { event.preventDefault(); at = Math.max(0, Math.min(found.length - 1, at + by)); }
    else if (event.key === 'Enter' && found[at]) { event.preventDefault(); pick(found[at]); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (query) query = ''; else close(); }
  };
</script>

{#snippet away()}<Empty sky="night" title="Search is away" line="It asks again when you type." />{/snippet}
{#snippet end({ title }: Found)}{#if has(title)}<Button bare size="small" material="glass" icon="check" label="It is on" />{/if}{/snippet}
{#snippet card(tile: Found, lit: boolean)}<Card place="search" name={tile.label} line={tile.line} art={tile.art} badges={has(tile.title) ? [{ id: 'on', icon: 'check', label: 'It is on' }] : []} corners={{ 'top-right': ['on'] }} as={lit ? 'near' : undefined} onclick={() => pick(tile)} />{/snippet}
<Search open={draft.finding} label="Search for something to put on" about="What could be on" {said} hint="Search" {query} foot list={words ? found : undefined} view="found" active={found[at]?.id} bind:input bind:element={button}
  onopen={() => (draft.finding = true)} onclose={close} ontype={(text) => { query = text; at = 0; }} onback={() => {}} onkeydown={keys}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={at} empty={planning.failed ? away : 'Nothing called that here'} loading={planning.found || planning.failed ? 0 : 3} onpick={pick} onpoint={(to) => (at = to)} {end} {card} carded={({ fit }) => fit === 'row'} />{/snippet}
</Search>
