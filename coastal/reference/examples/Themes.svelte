<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { value: 'glass' } };
</script>
<script lang="ts">
  import { Cell, Themes } from '../../index';
  import { titles } from '../made-up';
  import { themes } from '../themes';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Themes label="Themes" art={titles[0]!.wide} {themes} {...options} onpick={({ id }) => change('value', id)} add="New" onadd={() => {}}>{#snippet menu()}<Cell icon="copy" label="Copy" onclick={() => {}} />{/snippet}</Themes>
