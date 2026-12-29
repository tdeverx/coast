<!-- 3. The same as circles that make room for each other. What is loved grows, what is hated shrinks. -->
<script lang="ts">
  import { Crowd, Page, Section, Segmented } from '../../coastal';
  import { brushes } from './brush';
  import { faceOf, groups, say, type Taste } from './taste.svelte';
  import type { Said, Trait } from './weigh';
  let { taste }: { taste: Taste } = $props();
  let brush = $state('2'), part = $state(groups[0]!.name);
  const press = (trait: Trait) => { const how = Number(brush) as Said; taste.tell(trait, taste.person.said[trait] === how ? undefined : how); };
  const near: Record<Said, number> = { [-2]: 0, [-1]: 0.2, 1: 0.85, 2: 1 };
  const signs: Record<Said, string> = { [-2]: '🚫', [-1]: '👎', 1: '👍', 2: '❤️' };
  const all = $derived(groups.find(({ name }) => name === part)!.all.map((trait) => { const how = taste.person.said[trait]; return { name: say(trait), art: faceOf(trait), near: how ? near[how] : 0.55, sign: how ? signs[how] : undefined, open: () => press(trait) }; })); // by hand: far enough apart to see at once
</script>

<Page><Section title="Your taste" list="whole">
  {#snippet end()}<Segmented label="Which ones" options={groups.map(({ name }) => ({ value: name, label: name }))} bind:value={part} />{/snippet}
  <Segmented label="What a press says" options={brushes} bind:value={brush} />
  <Crowd label={part} people={all} />
</Section></Page>
