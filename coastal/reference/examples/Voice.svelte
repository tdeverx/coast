<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { who: [{ name: 'June' }], text: 'I missed my stop.', art: saltglass.wide } };
</script>
<script lang="ts">
  import { Card, Voice } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Voice who={[{ name: 'June' }]} {...options}><Card shape="wide" name={saltglass.name} art={saltglass.wide} /></Voice>
