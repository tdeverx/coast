<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Go to', marks: [...'ABCDEFGH'].map((says) => ({ id: says, says })) } };
</script>
<script lang="ts">
  import { Along, Card } from '../../index';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state('A');
</script>

<Along label="Go to" marks={[]} onto={(id: string) => (at = id)} {...options}><Card name={`At ${at}`} art={saltglass.tall} caption onclick={() => {}} /></Along>
