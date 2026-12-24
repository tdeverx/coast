<script lang="ts">
  import type {Snippet} from 'svelte';
  import FieldFrame from './FieldFrame.svelte';

  const {grouped, trigger=false, children}:{
    grouped:boolean; trigger?:boolean; children:Snippet;
  }=$props();
</script>

<FieldFrame stableFrame framePadding={!grouped} paintPlate={!grouped&&!trigger}>
  {@render children()}
</FieldFrame>
