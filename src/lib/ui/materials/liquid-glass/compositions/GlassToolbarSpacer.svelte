<script lang="ts" module>
  export type GlassToolbarSpacerProps = Omit<import('svelte/elements').HTMLAttributes<HTMLSpanElement>, 'children'> & { sizing?: 'flexible' | 'fixed' };
</script>
<script lang="ts">
  let { sizing = 'flexible', ...attrs }: GlassToolbarSpacerProps = $props();
</script>
<span {...attrs} aria-hidden="true" data-lg-toolbar-spacer data-sizing={sizing}></span>
