<!-- The social reaction choices are the same on a title and on a friend's activity. -->
<script lang="ts">
  import { Button, Cell } from 'coastal';
  import { emojis, reactionLabels } from '#lib/social/model.js';
  let { value, disabled, onpick }: { value?: string | null; disabled?: boolean; onpick: (sign: string) => void } = $props();
</script>

<Cell only label="Reaction">
  {#each emojis as sign (sign)}
    <Button bare material="none" {sign} label={reactionLabels[sign]} pressed={value === sign} passed={!!value} {disabled} onclick={() => onpick(sign)} />
  {/each}
</Cell>
