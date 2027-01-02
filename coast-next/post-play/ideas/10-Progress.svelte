<!-- 10. What comes next is the hero, as today. Under it stands your own progress row, so the other things you are in the middle of are one press away. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'Your progress row', says: 'The next one as the hero, as today, and your progress row under it for everything else you are in.' };
</script>
<script lang="ts">
  import { Button, Card, Hero, Rating, Text } from '../../../coastal';
  import { lead, progress, type Now } from '../lib';
  let { now }: { now: Now } = $props();
</script>

<div class="page">
  <Hero titles={[lead(now.it, now.starts)]}>{#snippet actions()}<Button material="clear" icon="play" label="Play now" onclick={now.again} /><Rating label="Your rating for {now.it.name}" bind:value={now.stars} />{/snippet}</Hero>
  <div class="under"><Text as="h3" role="title">Or carry on with</Text><div class="row">{#each progress as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} caption="inside" line={one.line} onclick={() => {}} />{/each}</div></div>
</div>

<style>
  .page { --size-hero: calc(100svh - var(--size-card) - 2 * var(--space-section)); --size-card: calc(100svh * 0.18); position: absolute; inset: 0; overflow: hidden; }
  .under { display: grid; gap: var(--space-gap); padding: var(--space-gap) var(--space-edge); }
  .row { display: flex; gap: var(--space-gap); }
</style>
