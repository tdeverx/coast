<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Subtitles', icon: 'subtitles', value: 'en' }, more: [{ title: 'value', all: { 'Nothing yet': { value: '' }, Several: { value: ['en', 'nl'] }, 'With a line': { line: 'For this movie' }, 'In groups': { groups: true }, 'Not the default': { value: 'nl', back: true } } }] };
</script>
<script lang="ts">
  import { Cells, Picker } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { groups, back, ...rest } = $derived(options);
  const all = $derived([{ value: 'en', label: 'English' }, { value: 'nl', label: 'Dutch' }, { value: 'fr', label: 'French' }].map((one, i) => ({ ...one, group: groups ? (i ? 'More' : 'Yours') : undefined })));
</script>

<Cells label="Example"><Picker {...rest} onreset={back && options.value !== 'en' ? () => change('value', 'en') : undefined} options={all} bind:value={() => options.value, (value) => change('value', value)} /></Cells>
