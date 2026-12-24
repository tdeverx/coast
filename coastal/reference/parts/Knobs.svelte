<!-- The options of one piece, each as the line that fits what it takes: an icon, what it is called, and at the end what it is set to. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Stack, Switch, Text } from '../../index';
  import { iconNames } from '../../elements/Icon.svelte';
  import type { Entry, Knob } from '../read';
  import { aboutOf, called, says, signOf, type Reference } from '../state.svelte';
  let { reference, entry }: { reference: Reference; entry: Entry } = $props();
  const knobs = $derived((entry.knobs ?? []).filter(({ takes }) => takes !== 'made')), given = $derived(reference.given(entry)), about = $derived(aboutOf(entry));
  /** First how it looks, then how it stands there now, then what is in it. */
  const groups = $derived([
    { title: 'Look', all: knobs.filter(({ takes }) => takes === 'choice') },
    { title: 'State', all: knobs.filter(({ takes }) => takes === 'switch') },
    { title: 'Content', all: knobs.filter(({ takes }) => takes !== 'choice' && takes !== 'switch') },
  ].filter(({ all }) => all.length));
  const now = ({ name, start }: Knob) => given[name] ?? start;
  /** A picker only knows words. */
  const picked = (knob: Knob, value: string) => reference.change(entry, knob.name, knob.values.find((one) => String(one) === value) ?? value);
  const none = { value: '', label: 'None' };
</script>

<Stack>
  {#if about.screen}<Cells label="Screen"><Picker icon="fullscreen" label="Screen" value={reference.phone ? 'phone' : 'wide'} options={[{ value: 'wide', label: 'Wide' }, { value: 'phone', label: 'Phone' }]} onchange={(value) => (reference.phone = value === 'phone')} /></Cells>{/if}
  {#each groups as { title, all } (title)}
    <Stack gap="nest"><Text as="h3">{title}</Text>
      <Cells label={title}>
        {#each all as knob (knob.name)}
          {@const icon = signOf(knob)}{@const label = called(knob.name)}
          {#if knob.takes === 'switch'}<Cell {icon} {label} hint={knob.note}><Switch bind:on={() => !!now(knob), (on) => reference.change(entry, knob.name, on)} /></Cell>
          {:else if knob.takes === 'choice'}<Picker {icon} {label} empty="None" value={String(now(knob) ?? '')} options={[...(knob.start === undefined && !knob.required && !knob.values.includes(false) ? [none] : []), ...knob.values.map((value) => ({ value: String(value), label: says(value) }))]} onchange={(value) => picked(knob, String(value))} />
          {:else if knob.takes === 'icon'}<Picker {icon} {label} empty="None" value={String(now(knob) ?? '')} options={[...(knob.required ? [] : [none]), ...iconNames.map((value) => ({ value, label: called(value), icon: value }))]} onchange={(value) => reference.change(entry, knob.name, String(value))} />
          {:else}<Cell {icon} {label} hint={knob.note}><Field kind={knob.takes === 'number' ? 'number' : 'text'} placeholder="None" bind:value={() => String(now(knob) ?? ''), (value) => reference.change(entry, knob.name, knob.takes === 'number' && value !== '' ? Number(value) : value)} /></Cell>{/if}
        {/each}
      </Cells>
    </Stack>
  {/each}
  <Button icon="undo" label="Reset" disabled={!reference.changed(entry)} onclick={() => reference.reset(entry)} />
</Stack>
