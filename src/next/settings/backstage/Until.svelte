<!-- What a page of Backstage shows once Coast answered, and until then that it is on its way, or why it does not come. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Waiting } from 'coastal';
  import Trouble from '../../Trouble.svelte';
  let { stage, what, again, children }: {
    stage: 'loading' | 'ready' | 'failed' | 'closed';
    /** What did not load, as the start of a sentence. */
    what: string;
    again: () => void;
    children: Snippet;
  } = $props();
</script>

{#if stage === 'loading'}<Waiting as="tiles" />
{:else if stage === 'closed'}<Trouble stage="closed" />
{:else if stage === 'failed'}<Trouble {what} onretry={again} />
{:else}{@render children()}{/if}
