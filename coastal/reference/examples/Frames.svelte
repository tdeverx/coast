<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Every title' } };
</script>
<script lang="ts">
  import { Card, Frames } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Frames {...options} items={titles} key={({ id }) => id}>{#snippet children(title: (typeof titles)[number], middle, bring)}<Card size="small" name={title.name} art={title.tall} aside={!middle} onclick={bring} />{/snippet}</Frames>
