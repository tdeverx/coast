<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    wide: true, base: { value: 'Morgan', kind: 'text' },
    with: { state: { message: 'What to say about that' }, required: { value: '' }, placeholder: { value: '' }, readonly: { value: 'coast.example/i/4F7K' } },
    more: [{ title: 'placeholder, note, rules', all: { Empty: { value: '', placeholder: 'Morgan' }, 'May stay empty': { value: '', placeholder: 'Optional' }, 'With a unit': { kind: 'number', value: '30', note: 'days' }, Rules: { kind: 'password', value: 'harbour', state: 'wrong', message: 'Not strong enough yet', rules: [{ label: 'At least 12 letters', met: false }, { label: 'No spaces', met: true }] } } }],
  };
</script>
<script lang="ts">
  import { Cell, Cells, Field } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const start: Record<string, string> = { email: 'morgan@coast.example', url: 'https://coast.example', tel: '555 0100', number: '12', date: '2026-12-24', month: '2026-12', time: '20:30', file: '', lines: 'The first line\nand one more', search: 'Night', password: 'harbour' };
  const value = $derived(options.value === 'Morgan' ? start[options.kind] ?? options.value : options.value);
</script>

<Cells label="Example"><Cell icon="user" label="Name"><Field {...options} bind:value={() => value, (value) => change('value', value)} /></Cell></Cells>
