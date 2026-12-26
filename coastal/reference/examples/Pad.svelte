<script module lang="ts">
  import { ferry, saltglass, sun } from '../made-up';
  import type { About } from '../examples';
  const page = (title: typeof ferry, day: number, when: string) => ({ id: title.id, name: title.name, art: title.tall, day, when });
  export const about: About = { base: { pages: [page(saltglass, 27, 'Sunday'), page(ferry, 28, 'Monday'), page(sun, 29, 'Tuesday')] } };
</script>
<script lang="ts">
  import { Pad } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Pad pages={[]} {...options} />
