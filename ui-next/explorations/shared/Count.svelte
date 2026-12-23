<!-- Lives in ui-next/system now. Kept so earlier imports still work. -->
<script lang="ts">import type { ComponentProps } from 'svelte'; import Count from '../../system/Count.svelte'; let props: ComponentProps<typeof Count> = $props();</script>
<Count {...props} />
