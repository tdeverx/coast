<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 4, 1] } };
</script>
<script lang="ts">
  import { Record, Widget } from '../../charts';
  import { tracks } from '../made-up-days';
  import { sun } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live round bare name="An album" says={options.on === undefined ? '286 plays' : `${tracks[options.on]!.value} plays`} note={options.on === undefined ? 'in all' : tracks[options.on]!.name} to={4} at={options.on} onat={(at) => change('on', at)}><Record {...options} {tracks} art={sun.tall} /></Widget>
