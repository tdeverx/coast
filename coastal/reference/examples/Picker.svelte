<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Subtitles', icon: 'subtitles', value: 'en' }, more: [{ title: 'value', all: { 'Nothing yet': { value: '' }, Several: { value: ['en', 'nl'] }, 'With a line': { line: 'For this film' } } }] };
</script>
<script lang="ts">
  import { Cells, Picker } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const all = [{ value: 'en', label: 'English' }, { value: 'nl', label: 'Dutch' }, { value: 'fr', label: 'French' }];
</script>

<Cells label="Example"><Picker {...options} options={all} bind:value={() => options.value, (value) => change('value', value)} /></Cells>
