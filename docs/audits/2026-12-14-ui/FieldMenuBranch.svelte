<script lang="ts">
  import type {Snippet} from 'svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import FieldChoiceCopy from './FieldChoiceCopy.svelte';

  const {label,icon,note,disabled,children}:{label:string;icon?:IconName;note?:string;disabled?:boolean;children:Snippet}=$props();
</script>

<Button menu panel fieldMenuRow {label} {disabled}>
  {#snippet trigger()}<FieldChoiceCopy {label} {icon} {note} branch/>{/snippet}
  {@render children()}
</Button>
