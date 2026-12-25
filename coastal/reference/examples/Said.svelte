<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Said, Widget } from '../../charts';
  import { june, rowan, morgan, sun } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let value = $state(0);
  const lines = [{ id: 'june', text: '8 out of 10. That last shot', from: { name: june.name, art: june.face } }, { id: 'rowan', text: 'Too long. Still cried', from: { name: rowan.name, art: rowan.face } }];
</script>

<Widget over name="Afterwards" says={sun.name} note="Monday, with June and Rowan"><Said {...options} art={sun.wide} {lines} you={{ name: morgan.name, art: morgan.face }} bind:value says={(stars) => `${stars * 2} out of 10`} label={`Your rating of ${sun.name}`} /></Widget>
