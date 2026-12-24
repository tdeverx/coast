<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Profiles' } };
</script>
<script lang="ts">
  import { Button, Frame, Panes, Stage } from '../../index';
  import { people, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const all = people.map((person, i) => ({ ...person, art: titles[i % titles.length].wide }));
</script>

{#snippet stage()}<Stage><Panes {...options} people={all} onpick={(id) => change('picked', id)}><Button label="Back" onclick={() => change('picked', undefined)} /></Panes></Stage>{/snippet}
<Frame {stage} />
