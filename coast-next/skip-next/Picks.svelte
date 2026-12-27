<!-- Which of them is shown: skip or next, and its number. -->
<script lang="ts">
  import { Button, Segmented, Swap, Text } from '../../coastal';
  import type { Demo } from './demo.svelte';
  import { ideas, round, type Kind } from './ideas';
  let { demo }: { demo: Demo } = $props();
  const idea = $derived(ideas[demo.kind][demo.idea]!);
</script>

<div class="picks">
  <div class="line"><Segmented label="What" options={[{ value: 'skip', label: 'Skip' }, { value: 'next', label: 'Next episode' }]} bind:value={() => demo.kind, (kind) => demo.start(kind as Kind, 9)} /><Button bare icon="replay" label="Again" onclick={() => demo.start()} /></div>
  <Segmented label="Idea" options={round[demo.kind].map((i) => ({ value: String(i), label: i === 9 ? 'New' : i ? String(i) : 'Today' }))} bind:value={() => String(demo.idea), (idea) => demo.start(demo.kind, Number(idea))} />
  <div class="says"><Text>{demo.idea && demo.idea < 9 ? `${demo.idea}. ` : ''}{idea.name}</Text><Text role="small" quiet>{idea.says}</Text></div>
</div>

<style>
  .picks { position: absolute; inset: var(--space-edge) var(--space-edge) auto; display: grid; justify-items: center; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); }
  .line { display: flex; gap: var(--space-nest); }
  .says { display: grid; justify-items: center; text-align: center; }
</style>
