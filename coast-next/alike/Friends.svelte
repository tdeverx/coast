<!-- Friends, with the rows of number 7 among the ones that are there today. -->
<script lang="ts">
  import { Avatar, Card, Page, Section } from '../../coastal';
  import Alike from './Alike.svelte';
  import Asked from './Asked.svelte';
  import { all, each } from './asks';
  import Of from './Of.svelte';
  import { backOf, icons, titles } from './taste.svelte';
  const clean = titles.filter(({ back }) => back);
  /** What each of them could be on right now: something they love, each another one. */
  const on = all.reduce<{ who: string; art?: string; title: (typeof clean)[number] }[]>((out, { who, face }) => { const title = clean.filter((one) => one.stars[who] !== undefined && !out.some((other) => other.title === one)).sort((a, b) => b.stars[who]! - a.stars[who]!)[0]; return title ? [...out, { who, art: face.art, title }] : out; }, []);
  const most = titles.map((title) => ({ title, by: Object.keys(title.stars).length })).sort((a, b) => b.by - a.by).slice(0, 14);
</script>

<Page>
  <Section title="Watching now">{#each on as { who, art, title } (who)}<Card shape="wide" caption name={title.name} line={who} icon={icons[title.kind]} art={backOf(title)} badges={[{ id: 'who', label: who, faces: [{ name: who, art }] }]} corners={{ 'top-left': ['who'] }} />{/each}</Section>
  {#if each[0]}<Asked ask={each[0]} />{/if}
  <Alike />
  {#if each[1]}<Asked ask={each[1]} />{/if}
  <Section title="Most watched between you">{#each most as { title, by } (title.id)}<Of of={title} line={`${by} of you`} />{/each}</Section>
  {#each each.slice(2) as ask (ask.id)}<Asked {ask} />{/each}
</Page>
