<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Around, Widget } from '../../charts';
  import { around, you } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(0), inside: string | undefined = $state();
</script>

<Widget bare name="Around" says={around[at]!.name} note={inside ? 'You’re in' : around[at]!.faces.map(({ name }) => name).join(' and ')}><Around {...options} things={around} {you} bind:at {inside} label="What is on right now" onjoin={(id) => (inside = id)} onleave={() => (inside = undefined)} /></Widget>
