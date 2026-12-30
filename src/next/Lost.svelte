<!-- The top of a page that has nothing to say yet, or could not find what it is about. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Hero, Waiting } from 'coastal';
  import { failedOf, goneOf, unanswered, weathers } from './trouble';
  let { stage, what = 'page', name, why = 'It may have been removed, or the link is not right.', full = true, onretry, children }: {
    stage: 'loading' | 'gone' | 'failed';
    /** What is not there, as one word. */
    what?: string;
    /** Its name, where that says more than that it isn’t here. */
    name?: string;
    /** Why it may not be there. */
    why?: string;
    /** As high as the screen while it loads. Not where what comes under it is there already. */
    full?: boolean;
    onretry?: () => void;
    /** The way on from what is gone. Without it, home. */
    children?: Snippet;
  } = $props();
</script>

{#if stage === 'loading'}<Hero {full} titles={[{ id: 'loading', name: '', sky: 'dusk' }]}>{#snippet actions()}<Waiting as="buttons" />{/snippet}</Hero>
{:else}
  <Hero full titles={[{ id: stage, name: stage === 'gone' ? name ?? goneOf(what) : failedOf('This page'), story: stage === 'gone' ? why : unanswered, sky: weathers[stage] }]}>
    {#snippet actions()}
      {#if stage === 'failed'}<Button material="clear" icon="retry" label="Try again" onclick={onretry} />{/if}
      {#if stage === 'gone' && children}{@render children()}{:else}<Button material="clear" icon="home" label="For You" href="/for-you" />{/if}
    {/snippet}
  </Hero>
{/if}
