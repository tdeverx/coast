<!-- In the place of what did not load, is gone, or is not open to whoever looks. A whole page of it is a `Lost`, a line in a list an `Again`. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, Empty } from 'coastal';
  import { failedOf, goneOf, unanswered, weathers } from './trouble';
  let { stage = 'failed', what, line, dialog = false, caption = false, busy = false, onretry, children }: {
    stage?: 'failed' | 'gone' | 'closed';
    /** What did not load, as the start of a sentence: "Your requests". What is gone, as one word: "request". */
    what?: string;
    /** Why, where more is known than that Coast did not answer. */
    line?: string;
    /** In a dialog there is no sky. */
    dialog?: boolean;
    /** In a row of cards with their name under them. */
    caption?: boolean;
    busy?: boolean;
    onretry?: () => void;
    /** The way on from what is gone. */
    children?: Snippet;
  } = $props();
  const title = $derived(stage === 'failed' ? failedOf(what) : stage === 'gone' ? goneOf(what ?? 'page') : 'Not open to you');
  const why = $derived(line ?? (stage === 'failed' ? unanswered : stage === 'gone' ? 'Someone may have deleted it.' : 'The owner decides which parts of the server an admin sees.'));
</script>

{#snippet does()}
  {#if onretry}<Button material={dialog ? 'glass' : 'clear'} icon="retry" label="Try again" {busy} onclick={onretry} />{/if}
  {@render children?.()}
{/snippet}
<Empty {title} line={why} {caption} sky={dialog ? undefined : weathers[stage === 'failed' && busy ? 'trying' : stage]} icon={dialog ? 'warning' : undefined} children={onretry || children ? does : undefined} />
