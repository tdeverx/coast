<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { id: 'one', says: '2024' } };
</script>
<script lang="ts">
  import { Card, Stop, Stops } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Stops label="A story" at="one"><Stop {...options}><Card shape="wide" name={titles[0]!.name} art={titles[0]!.wide} caption="inside" /></Stop></Stops>
