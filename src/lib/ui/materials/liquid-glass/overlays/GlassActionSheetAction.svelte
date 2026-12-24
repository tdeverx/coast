<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import GlassDialogAction from './GlassDialogAction.svelte';
  let { variant = 'secondary', ...props }: Omit<ComponentProps<typeof GlassDialogAction>, 'variant'> & {
    variant?: 'secondary' | 'primary' | 'destructive' | 'cancel';
  } = $props();
</script>
<GlassDialogAction {...props} data-lg-sheet-action={variant} variant={variant === "cancel" ? "secondary" : variant} />
