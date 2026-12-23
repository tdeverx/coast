<script lang="ts">
  import type {Snippet} from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  const {children,resizable=false,stableFrame=false,plateBlockSize,framePadding=true,paintPlate=true}: {
    children:Snippet; resizable?:boolean; stableFrame?:boolean; plateBlockSize?:number; framePadding?:boolean; paintPlate?:boolean;
  }=$props();
</script>

<AuthSurface fieldSurface {resizable} {stableFrame} {plateBlockSize} {framePadding} {paintPlate}>{@render children()}</AuthSurface>
