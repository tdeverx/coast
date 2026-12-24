<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { same: ['past'] };
</script>
<script lang="ts">
  import { Plane, Surface, Text } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate art={saltglass.wide}><Plane><Surface material="glass" fit><Text>Stays sharp</Text></Surface></Plane></Plate>
