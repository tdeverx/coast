<!-- Lives in ui-next/system now. Kept so earlier imports still work. -->
<script lang="ts">import type { ComponentProps } from 'svelte'; import Faces from '../../system/Faces.svelte'; let props: ComponentProps<typeof Faces> = $props();</script>
<Faces {...props} />
