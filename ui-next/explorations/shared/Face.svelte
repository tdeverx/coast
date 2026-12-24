<!-- Lives in ui-next/system now. Kept so earlier imports still work. -->
<script lang="ts">import type { ComponentProps } from 'svelte'; import Face from '../../system/Face.svelte'; let props: ComponentProps<typeof Face> = $props();</script>
<Face {...props} />
