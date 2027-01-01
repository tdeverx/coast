<!-- What can be done with one part: the main thing in words, then icons. -->
<script lang="ts">
  import { Button, Stack } from '../../coastal';
  import { mine, wordsOf, type Inside, type Part } from './data.svelte';
  let { inside, part, label, onseen }: { inside: Inside; part: Part; /** In place of its usual word. */ label?: string; /** After it was ticked. */ onseen?: () => void } = $props();
  const words = $derived(wordsOf(inside)), state = $derived(mine.state(part)), sealed = $derived(mine.sealed(inside, part));
</script>

<Stack across gap="nest">
  {#if state === 'missing'}<Button icon="plus" label="Request" onclick={() => {}} />
  {:else if state === 'soon'}<Button icon="bell" label="Remind me" onclick={() => {}} />
  {:else}<Button icon={words.icon} label={label ?? (state === 'half' ? words.go : state === 'seen' ? words.again : words.play)} onclick={() => {}} />{/if}
  {#if state !== 'soon'}<Button bare material="none" icon={state === 'seen' ? 'checkCircle' : 'check'} pressed={state === 'seen'} label={words.seen} onclick={() => { mine.flip(part); if (mine.state(part) === 'seen') onseen?.(); }} />{/if}
  {#if sealed}<Button bare material="none" icon="eye" label="Show it anyway" onclick={() => { mine.peeked[part.id] = true; }} />{/if}
</Stack>
