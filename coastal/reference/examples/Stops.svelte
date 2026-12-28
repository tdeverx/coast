<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'A story' } };
</script>
<script lang="ts">
  import { Card, Stop, Stops } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Stops at="2" {...options}>{#each titles as title, i (title.id)}<Stop id={String(i)} says={String(2020 + i)} passed={i < 2}><Card shape="wide" name={title.name} art={title.wide} caption="inside" /></Stop>{/each}</Stops>
