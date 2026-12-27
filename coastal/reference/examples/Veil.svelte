<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { art: saltglass.tall }, with: { text: { as: 'words' }, back: { as: 'turn', open: true }, peaks: { as: 'sound' } }, more: [{ title: 'What it holds back', all: { sleeve: { as: 'sleeve', text: 'A storm\nOne boat' }, words: { as: 'words', shape: 'wide', art: saltglass.wide, text: 'Keep the lamp lit.' }, sound: { as: 'sound', shape: 'wide', art: saltglass.wide, peaks: [0.3, 0.8, 0.5, 1, 0.6, 0.2, 0.7] }, turn: { as: 'turn', back: ferry.tall, text: 'Night Ferry', open: true } } }] };
</script>
<script lang="ts">
  import { Card, Veil } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet picture()}<Veil art={saltglass.tall} {...options} />{/snippet}
<Card name={saltglass.name} shape={options.shape} {picture} onclick={() => {}} />
