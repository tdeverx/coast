<!-- A title as Coast shows it anywhere: its card, with what is known about it, in the corners someone picked. -->
<script lang="ts">
  import { Card, Cell } from '../../coastal';
  import { badgesOf, type Kind } from './badges';
  import { places } from './places.svelte';
  import type { Shown } from './titles';
  let { title, kind = 'film', caption = false, onopen = () => {}, onplay = () => {} }: { title: Shown; kind?: Kind; caption?: boolean; onopen?: () => void; onplay?: () => void } = $props();
  const wide = $derived(kind === 'episode' || kind === 'album');
</script>

{#snippet menu()}
  <Cell icon="play" label="Play" onclick={onplay} />
  <Cell icon="bookmark" label="Keep for later" onclick={() => {}} />
  <Cell icon="star" label="Rate" onclick={() => {}} />
  <Cell icon="share" label="Share" onclick={() => {}} />
{/snippet}

<Card name={title.name} art={wide ? title.wide : title.tall} shape={kind === 'episode' ? 'wide' : kind === 'album' ? 'square' : 'poster'} {caption} line={title.line}
  badges={badgesOf(title.facts)} corners={places.now[kind]} action={{ icon: 'play', label: `Play ${title.name}`, onclick: onplay }} {menu} onclick={onopen} />
