<!-- One thing someone can have a taste for, with what they said. Pressed, that can be changed. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import type { TasteChoice, TasteLine } from '#lib/social/taste-page.js';
  import Answers from './Answers.svelte';
  import { answerOf, taste } from './taste.svelte';
  import { exceptSays, faceOf } from './words';
  let { one }: { one: TasteChoice & Partial<Pick<TasteLine, 'except'>> } = $props();
  const how = $derived(taste.how(one.trait));
</script>

{#snippet menu()}<Answers what={one} />{/snippet}
<Cell art={faceOf(one)[0]} label={one.name} value={how && answerOf(how).label} line={one.picks ? 'Choose a person' : how && exceptSays(one.except)} {menu} />
