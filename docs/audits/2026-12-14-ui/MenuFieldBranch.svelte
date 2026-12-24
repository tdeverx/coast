<script lang="ts">
  import type {Snippet} from 'svelte';
  import type {IconName} from '#lib/ui/components/Icon.svelte';
  import FieldItem from './FieldItem.svelte';
  const {label,icon,note,children}:{label:string;icon:IconName;note?:string;children:Snippet}=$props();
</script>

<FieldItem {label} {icon} {note} branch={children}/>
