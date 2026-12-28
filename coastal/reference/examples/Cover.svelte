<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { as: 'book', thick: 0.5 } };
</script>
<script lang="ts">
  import { Hero } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Hero place="across" titles={[{ id: 'cover', name: 'Low Sun', facts: ['June Alder', '320 pages'], cover: { art: options.art ?? titles[3]!.tall, as: options.as, thick: options.thick } }]} />
