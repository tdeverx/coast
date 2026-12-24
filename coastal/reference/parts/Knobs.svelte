<!-- The options of one piece, each as the control that fits what it takes. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Stack, Switch } from '../../index';
  import { iconNames } from '../../elements/Icon.svelte';
  import type { Entry, Knob } from '../read';
  import type { Reference } from '../state.svelte';
  let { reference, entry }: { reference: Reference; entry: Entry } = $props();
  const knobs = $derived((entry.knobs ?? []).filter(({ takes }) => takes !== 'made')), given = $derived(reference.given(entry));
  const now = ({ name, start }: Knob) => given[name] ?? start;
  const said = (value: unknown) => (value === true ? 'On' : value === false ? 'Off' : String(value));
  /** A picker only knows words. */
  const picked = (knob: Knob, value: string) => reference.change(entry, knob.name, knob.values.find((one) => String(one) === value) ?? value);
  const none = { value: '', label: 'None' };
</script>

<Stack>
  <Cells label="Options of {entry.name}">
    {#each knobs as knob (knob.name)}
      {#if knob.takes === 'switch'}<Cell label={knob.name} hint={knob.note}><Switch bind:on={() => !!now(knob), (on) => reference.change(entry, knob.name, on)} /></Cell>
      {:else if knob.takes === 'choice'}<Picker label={knob.name} empty="None" value={String(now(knob) ?? '')} options={[...(knob.start === undefined && !knob.required && !knob.values.includes(false) ? [none] : []), ...knob.values.map((value) => ({ value: String(value), label: said(value) }))]} onchange={(value) => picked(knob, String(value))} />
      {:else if knob.takes === 'icon'}<Picker label={knob.name} empty="None" value={String(now(knob) ?? '')} options={[...(knob.required ? [] : [none]), ...iconNames.map((value) => ({ value, label: value, icon: value }))]} onchange={(value) => reference.change(entry, knob.name, String(value))} />
      {:else}<Cell label={knob.name} hint={knob.note}><Field kind={knob.takes === 'number' ? 'number' : 'text'} placeholder="None" bind:value={() => String(now(knob) ?? ''), (value) => reference.change(entry, knob.name, knob.takes === 'number' && value !== '' ? Number(value) : value)} /></Cell>{/if}
    {/each}
  </Cells>
  <Button icon="undo" label="Reset" disabled={!reference.changed(entry)} onclick={() => reference.reset(entry)} />
</Stack>
