<!-- The one question before something that opens Coast up or takes something away. -->
<script lang="ts">
  import { Button, Dialog } from '../../coastal';
  import { asker, type Ask } from './ask.svelte';
  let last = $state.raw<Ask>();
  $effect.pre(() => { if (asker.now) last = asker.now; });
  const no = () => { asker.now = undefined; };
</script>

<Dialog bind:open={() => !!asker.now, (open) => { if (!open) no(); }} alert title={last?.title ?? ''} message={last?.message}>
  {#snippet actions()}<Button label="Cancel" onclick={no} /><Button tinted danger={last?.danger} label={last?.yes ?? ''} onclick={() => { const { run } = asker.now ?? {}; no(); run?.(); }} />{/snippet}
</Dialog>
