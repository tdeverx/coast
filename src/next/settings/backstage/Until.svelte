<!-- What a page of Backstage shows once Coast answered, and until then that it is on its way, or why it does not come. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Empty, Waiting } from 'coastal';
  let { stage, what, again, children }: {
    stage: 'loading' | 'ready' | 'failed' | 'closed';
    /** What can’t be reached, as the start of a sentence. */
    what: string;
    again: () => void;
    children: Snippet;
  } = $props();
</script>

{#if stage === 'loading'}<Waiting as="tiles" />
{:else if stage === 'closed'}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />
{:else if stage === 'failed'}<Empty sky="fog" title={`${what} can’t be reached`} line="Coast did not answer. Try again in a moment."><Button material="clear" icon="retry" label="Try again" onclick={again} /></Empty>
{:else}{@render children()}{/if}
