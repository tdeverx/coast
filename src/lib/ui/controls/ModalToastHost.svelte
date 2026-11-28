<script lang="ts">
  import Toast from '../components/Toast.svelte';
  import { temporaryFeedback } from '../action-feedback.svelte.js';
  import { useClient } from '../client-context.js';
  import { raiseToastStack } from './notification-toasts.js';

  let { id }: { id: string } = $props();
  const { feedback } = useClient();
</script>

{#if feedback.activeHost === id && (feedback.current || feedback.notifications)}
  <div class="toasts" popover="manual" use:raiseToastStack>
    {#if feedback.notifications}
      {@render feedback.notifications()}
    {:else if feedback.current}
      {#key feedback.current}
        <Toast text={feedback.current.text} kind={feedback.current.kind} error={feedback.current.error} busy={feedback.current.busy}
          persistent={!temporaryFeedback(feedback.current)} autoDismiss={temporaryFeedback(feedback.current)}
          actionLabel={feedback.current.undo?'Undo':feedback.current.actionLabel??'Retry'}
          onaction={feedback.current.undo || feedback.current.retry ? feedback.act : undefined}
          ondismiss={() => feedback.clear()} dismissLabel="Dismiss action feedback" />
      {/key}
    {/if}
  </div>
{/if}
