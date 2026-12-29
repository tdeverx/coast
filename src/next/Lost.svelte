<!-- The top of a page that has nothing to say yet, or could not find what it is about. -->
<script lang="ts">
  import { Button, Hero, Waiting } from 'coastal';
  let { stage, what = 'page', why = 'It may have been removed, or the link is not right.', full = true, onretry }: {
    stage: 'loading' | 'gone' | 'failed';
    /** What is not there, as one word. */
    what?: string;
    /** Why it may not be there. */
    why?: string;
    /** As high as the screen while it loads. Not where what comes under it is there already. */
    full?: boolean;
    onretry?: () => void;
  } = $props();
</script>

{#if stage === 'loading'}<Hero {full} titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
{:else}
  <Hero full titles={[{ id: stage, name: stage === 'gone' ? `This ${what} isn’t here` : 'This page can’t be reached', story: stage === 'gone' ? why : 'Coast did not answer. Try again in a moment.', sky: 'dusk' }]}>
    {#snippet actions()}
      {#if stage === 'failed'}<Button material="clear" icon="retry" label="Try again" onclick={onretry} />{/if}
      <Button material="clear" icon="home" label="For You" href="/for-you" />
    {/snippet}
  </Hero>
{/if}
