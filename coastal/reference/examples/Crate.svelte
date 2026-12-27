<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Button, Crate } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(0);
  const none = () => {};
</script>

<Crate label="Your records" sleeves={titles.map(({ id, name, wide }) => ({ id, name, line: 'June Alder', art: wide }))} bind:at onopen={none}>{#snippet children()}<Button material="clear" icon="play" label="Play" onclick={none} />{/snippet}</Crate>
