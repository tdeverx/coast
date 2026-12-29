<!-- What can be put at the end of the queue, as the lines of a menu. -->
<script lang="ts">
  import { Cell, Divider } from '../../coastal';
  import type { Demo } from './demo.svelte';
  let { demo }: { demo: Demo } = $props();
</script>

{#each demo.more as one (one.id)}<Cell art={one.art} label={one.name} line={one.line} keeps onclick={() => demo.add(one)} />{:else}<Cell label="Nothing more to add" disabled onclick={() => {}} />{/each}
<Divider />
<Cell icon="play" label="Play saved queue" onclick={() => demo.start(demo.what)} />
