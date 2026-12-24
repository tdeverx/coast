<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'Saltglass' } };
</script>
<script lang="ts">
  import { Cell, Media, Options } from '../../index';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const none = () => {};
</script>

{#snippet menu()}<Cell icon="plus" label="Add to a list" onclick={none} /><Cell icon="share" label="Share" onclick={none} />{/snippet}
<Options {...options} {menu}><Media art={saltglass.tall} name={saltglass.name} /></Options>
