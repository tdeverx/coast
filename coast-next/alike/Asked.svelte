<!-- One friend and what they are good for: first what they loved of it and you have not seen, then what you both know. -->
<script lang="ts">
  import { Avatar, Cutout, Section, Text } from '../../coastal';
  import type { Asked } from './asks';
  import Of from './Of.svelte';
  import { titleOf } from './taste.svelte';
  let { ask }: { ask: Asked } = $props();
  const { name, pair, fresh, both, apart } = $derived(ask);
  const say = (apart: number) => (apart < 0.4 ? 'They think as you do' : apart < 0.9 ? 'Half a star from you' : 'Further from you, still the nearest');
</script>

{#snippet says()}<Avatar name={pair.who} art={pair.face.art} /><Text role="title">Ask {pair.who} about</Text><Cutout text={name.toLowerCase()} art={titleOf(both[0]!.id).wide ?? both[0]!.tall} /><Text quiet>{say(apart)}</Text>{/snippet}
<Section title={`Ask ${pair.who} about ${name.toLowerCase()}`} {says}>
  {#each fresh as title (title.id)}<Of of={title} line={`${pair.who} gave it ${title.stars[pair.who]}, new to you`} />{/each}
  {#each both as title (title.id)}<Of of={title} line={`You ${title.you}, ${pair.who} ${title.them}`} />{/each}
</Section>
