<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Three stories' } };
</script>
<script lang="ts">
  import { Card, Lanes } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const lanes = [{ id: 'main', name: 'Main', colour: 'var(--danger)', items: [0, 2, 3, 5].map((i) => titles[i]!.id) }, { id: 'side', name: 'Beside it', colour: 'var(--info)', items: [1, 4].map((i) => titles[i]!.id) }];
</script>

<Lanes {...options} {lanes} order={titles.map(({ id }) => id)} meetings={[{ from: titles[1]!.id, to: titles[2]!.id, colour: 'var(--info)' }]}>{#snippet children(id)}{@const title = titles.find((one) => one.id === id)!}<Card name={title.name} art={title.tall} />{/snippet}</Lanes>
