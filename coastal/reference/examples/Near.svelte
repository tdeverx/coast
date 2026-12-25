<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 3, 1] } };
</script>
<script lang="ts">
  import { Near, Widget } from '../../charts';
  import { morgan, people } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const near = people.slice(1).map(({ name, face }, i) => ({ name, art: face, match: 92 - i * 9 }));
</script>

<Widget live round name="Closest taste" says={`${near[options.on ?? 0]!.match}%`} note={near[options.on ?? 0]!.name} to={3} at={options.on} onat={(at) => change('on', at)}><Near {...options} me={{ name: morgan.name, art: morgan.face }} people={near} /></Widget>
