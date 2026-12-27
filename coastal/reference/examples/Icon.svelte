<script module lang="ts">
  import type { About } from '../examples';
  import { iconNames } from '../../elements/Icon.svelte';
  export const about: About = { base: { name: 'heart' }, with: { tone: { name: 'info' }, turned: { name: 'right' } }, more: [{ title: 'name', all: Object.fromEntries(iconNames.map((name) => [name, { name }])) }] };
</script>
<script lang="ts">
  import { Icon } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Icon {...options} />
