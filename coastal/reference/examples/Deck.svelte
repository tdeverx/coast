<script module lang="ts">
  import { ferry, saltglass, sun } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Lighthouse Trilogy', line: '3 films', arts: [saltglass.tall, ferry.tall, sun.tall] } };
</script>
<script lang="ts">
  import { Deck } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Deck name="Lighthouse Trilogy" arts={[saltglass.tall]} {...options} />
