<script module lang="ts">
  import { ferry, saltglass, sun } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Tidewater', line: '9 movies, 3 shows', arts: [saltglass.wide, ferry.tall, sun.tall] } };
</script>
<script lang="ts">
  import { World } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<World name="Tidewater" arts={[saltglass.wide]} {...options} />
