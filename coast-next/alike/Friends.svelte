<!-- Friends, with who to ask about what from number 7. Who is most like you and what is most watched stay off it. -->
<script lang="ts">
  import { Avatar, Card, Page, Section } from '../../coastal';
  import Asked from './Asked.svelte';
  import { all, each } from './asks';
  import { backOf, icons, titles } from './taste.svelte';
  const clean = titles.filter(({ back }) => back);
  /** What each of them could be on right now: something they love, each another one. */
  const on = all.reduce<{ who: string; art?: string; title: (typeof clean)[number] }[]>((out, { who, face }) => { const title = clean.filter((one) => one.stars[who] !== undefined && !out.some((other) => other.title === one)).sort((a, b) => b.stars[who]! - a.stars[who]!)[0]; return title ? [...out, { who, art: face.art, title }] : out; }, []);
</script>

<Page>
  <Section title="Watching now">{#each on as { who, art, title } (who)}<Card shape="wide" caption name={title.name} line={who} icon={icons[title.kind]} art={backOf(title)} badges={[{ id: 'who', label: who, faces: [{ name: who, art }] }]} corners={{ 'top-left': ['who'] }} />{/each}</Section>
  {#each each as ask (ask.id)}<Asked {ask} />{/each}
</Page>
