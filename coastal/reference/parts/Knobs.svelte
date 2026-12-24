<!-- The options of one piece, each as the line that fits what it takes: an icon, what it is called, and at the end what it is set to. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Slider, Stack, Switch } from '../../index';
  import { iconNames } from '../../elements/Icon.svelte';
  import type { Entry, Knob } from '../read';
  import { aboutOf, called, ready, says, signOf, type Reference } from '../state.svelte';
  let { reference, entry, small }: { reference: Reference; entry: Entry; /** There is only one width it can have. */ small: boolean } = $props();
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
  const looks = $derived(ready(entry));
  /** One panel wide is what a line gets. What has a screen of its own starts as wide as there is room. */
  const sizes = { min: 320, max: 1400, step: 10 }, wide = $derived(reference.width ?? (about.screen ? sizes.max : 360));
  const none = { value: '', label: 'None' };
</script>

<Stack>
  {#if looks.length || (!small && (about.screen || about.wide))}<Cells title="Example">
    {#if looks.length}<Picker icon="layers" label="Variant" empty="Normal" value={reference.ready(entry)} onreset={reference.ready(entry) ? () => reference.pick(entry, '') : undefined} options={[{ value: '', label: 'Normal' }, ...looks.map(({ id, group, name }) => ({ value: id, label: name, group: looks[0]!.group === looks.at(-1)!.group ? undefined : group }))]} onchange={(id) => reference.pick(entry, String(id))} />{/if}
    {#if !small && (about.screen || about.wide)}<Cell icon="ruler" label="Width" value={about.screen && reference.width === undefined ? 'Whole' : `${wide}`} onreset={reference.width === undefined ? undefined : () => (reference.width = undefined)}><Slider {...sizes} says={(px) => `${px} pixels`} bind:value={() => wide, (px) => (reference.width = px)} /></Cell>{/if}
  </Cells>{/if}
  {#each groups as { title, all } (title)}
    <Cells {title}>
      {#each all as knob (knob.name)}
        {@const icon = signOf(knob)}{@const label = called(knob.name)}{@const onreset = reference.undo(entry, knob)}
        {#if knob.takes === 'switch'}<Cell {icon} {label} {onreset} hint={knob.note}><Switch bind:on={() => !!now(knob), (on) => reference.change(entry, knob.name, on)} /></Cell>
        {:else if knob.takes === 'choice'}<Picker {icon} {label} {onreset} empty="None" value={String(now(knob) ?? '')} options={[...(knob.start === undefined && !knob.required && !knob.values.includes(false) ? [none] : []), ...knob.values.map((value) => ({ value: String(value), label: says(value) }))]} onchange={(value) => picked(knob, String(value))} />
        {:else if knob.takes === 'icon'}<Picker {icon} {label} {onreset} empty="None" value={String(now(knob) ?? '')} options={[...(knob.required ? [] : [none]), ...iconNames.map((value) => ({ value, label: called(value), icon: value }))]} onchange={(value) => reference.change(entry, knob.name, String(value))} />
        {:else if about.range?.[knob.name]}{@const [min, max, step] = about.range[knob.name]!}{@const amount = Number(now(knob) ?? min)}<Cell {icon} {label} {onreset} hint={knob.note} value={String(Number(amount.toFixed(2)))}><Slider {min} {max} {step} bind:value={() => amount, (value) => reference.change(entry, knob.name, value)} /></Cell>
        {:else}<Cell {icon} {label} {onreset} hint={knob.note}><Field kind={knob.takes === 'number' ? 'number' : 'text'} placeholder="None" bind:value={() => String(now(knob) ?? ''), (value) => reference.change(entry, knob.name, knob.takes === 'number' && value !== '' ? Number(value) : value)} /></Cell>{/if}
      {/each}
    </Cells>
  {/each}
  <Stack across><Button icon="undo" label="Reset" disabled={!reference.changed(entry)} onclick={() => reference.reset(entry)} /><Button icon="play" label="Play again" onclick={() => reference.again++} /></Stack>
</Stack>
