<!-- The fourth way: friends have no page. What they do stands where someone already is, on For You and on the page of a title. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import type { Title } from '../search/brain/library';
  import { names, nearly, planned, seen, someone, words, watching, type Did } from './data';
  import Night from './Night.svelte';
  import Now from './Now.svelte';
  import One from './One.svelte';
  import { useCompany } from './state.svelte';
  let { part, title }: { part: 'now' | 'plans' | 'words' | 'said'; title?: Title } = $props();
  const core = useCore(), company = useCompany();
  /** What some of them said about this one: their words are made up, so they fit any. */
  const about = $derived(title ? names.slice(0, 5).map((name, i): Did => ({ ...words[i % words.length]!, ...seen(title), id: title.id, who: [name], line: `“${words[i % words.length]!.says}”`, stars: 5 - (i % 3), days: i })) : []);
</script>

{#if part === 'now'}<Section title="Friends right now" steps>{#each watching as one (one.name)}<Now who={one} named />{/each}</Section>
{:else if part === 'plans'}<Section title="Planned together" steps>{#each planned as night (night.thing.id)}<Night {night} />{/each}</Section>
{:else if part === 'words'}<Section title="What friends said" steps>{#each words as one (one.id)}<One {one} who={one.who} />{/each}</Section>
{:else}<Section title="What friends said" steps>{#each about as one (one.who[0])}<Card shape="circle" caption name={one.who[0]!} line={`${one.stars} stars, ${nearly(-one.days)}`} art={someone(one.who[0]).face.art} onclick={() => { company.talk = one; core.hub = true; }} />{/each}</Section>{/if}
