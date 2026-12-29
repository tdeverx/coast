<!-- One thing someone said: a line in the list, or a badge. Pressed, it can be changed. -->
<script lang="ts">
  import { Button, Cell } from '../../coastal';
  import Answers from './Answers.svelte';
  import { answerOf, faceOf, say, word, type Taste } from './taste.svelte';
  import type { Said, Trait } from './weigh';
  let { taste, trait, how, line, badge = false }: { taste: Taste; trait: Trait; how?: Said; line?: string; badge?: boolean } = $props();
  const answer = $derived(how && answerOf(how)), except = $derived(taste.exceptions.find((one) => one.from === trait));
</script>

{#snippet menu()}<Answers {taste} {trait} />{/snippet}
{#if badge}<Button icon={answer?.icon} label={`${answer?.label} ${word(trait)}`} {menu} />
{:else}<Cell art={faceOf(trait)} label={say(trait)} value={answer?.label} line={line ?? (except && `Except ${word(except.because)}${except.many ? `, ${except.many} rated ${except.stars!.toFixed(1)}` : ''}`)} {menu} />{/if}
