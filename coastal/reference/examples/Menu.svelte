<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'More' }, same: ['here'] };
</script>
<script lang="ts">
  import { Button, Cell } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const none = () => {};
</script>

{#snippet lists()}{#each ['Winter evenings', 'With Rowan'] as name (name)}<Cell label={name} pressed={name === 'With Rowan'} keeps onclick={none} />{/each}{/snippet}
{#snippet cells()}<Cell icon="plus" label="Add to a list" menu={lists} /><Cell icon="share" label="Share" onclick={none} /><Cell icon="trash" label="Remove" danger onclick={none} />{/snippet}
<!-- Nobody places a <Menu> by hand. What opens one hands it its cells. -->
<Button icon="more" label={options.label} menu={cells} />
