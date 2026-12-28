<!-- One thing of Backstage, as a line that leads to it. -->
<script lang="ts">
  import { Cell } from '../../../coastal';
  import type { Thing } from './things.svelte';
  let { one, onclick }: { one: Thing; onclick: () => void } = $props();
</script>

<Cell icon={one.art ? undefined : one.icon} art={one.art} tone={one.tone} label={one.name} value={one.says} opens {onclick} />
