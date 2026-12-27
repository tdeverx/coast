<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    base: { label: 'Example', value: 'one', of: 'words' },
    more: [{ title: 'options', all: { Words: {}, Icons: { of: 'icons' }, Tones: { of: 'tones' }, 'One is off': { of: 'off' }, 'More than fit': { of: 'many' } } }],
  };
</script>
<script lang="ts">
  import { Segmented, type IconName } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { of, ...rest } = $derived(options);
  const names = ['one', 'two', 'three'], label = (name: string) => name[0]!.toUpperCase() + name.slice(1);
  const icons: IconName[] = ['film', 'headphones', 'book'], tones = ['success', 'warning', 'danger'] as const;
  const all = $derived(of === 'many' ? ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'].map((value) => ({ value, label: label(value) }))
    : names.map((value, i) => ({ value, label: label(value), icon: of === 'icons' ? icons[i] : undefined, tone: of === 'tones' ? tones[i] : undefined, disabled: of === 'off' && i === 2 })));
</script>

<Segmented {...rest} options={all} bind:value={() => options.value, (value) => change('value', value)} />
