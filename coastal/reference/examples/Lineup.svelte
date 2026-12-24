<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Profiles' } };
</script>
<script lang="ts">
  import { Dock, Frame, Lineup, Stage } from '../../index';
  import { ferry, people } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet stage()}<Stage art={ferry.wide}><Dock at="center" wide><Lineup {...options} {people} onpick={(id) => change('asks', options.asks === id ? undefined : id)} /></Dock></Stage>{/snippet}
<Frame {stage} />
