<!-- Lives in ui-next/system now. Kept so earlier imports still work. -->
<script lang="ts">import type { ComponentProps } from 'svelte'; import Bar from '../../system/Bar.svelte'; let props: ComponentProps<typeof Bar> = $props();</script>
<Bar {...props} />
