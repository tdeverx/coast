<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Avatar, Heads, Stack } from '../../index';
  import { june, morgan, rowan, sol } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const faces = [june, rowan, sol].map(({ name, face }) => ({ name, art: face }));
</script>

{#if options.behind}<Stack gap="nest" across={!options.upright}><Avatar name={morgan.name} art={morgan.face} status={{ label: 'Online', tone: 'success' }} /><Heads {faces} {...options} /></Stack>{:else}<Heads {faces} {...options} />{/if}
