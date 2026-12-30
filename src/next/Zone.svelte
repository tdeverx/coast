<!-- A time zone: a few to pick from, and any other by its name. It saves nothing itself, it hands over what was chosen. -->
<script lang="ts">
  import { Cell, Field, Picker } from 'coastal';
  import { isZone, place, zones } from '#lib/zones.js';
  let { value, label = 'Time zone', line, disabled = false, onchange }: {
    value: string;
    label?: string;
    line?: string;
    disabled?: boolean;
    onchange: (zone: string) => void;
  } = $props();
  let odd = $state(false);
  const choices = $derived([...new Set([...zones, value].filter(Boolean))].map((value) => ({ value, label: place(value), line: value })));
  const elsewhere = (name: string) => { odd = !!name.trim() && !isZone(name.trim()); if (name.trim() && !odd) onchange(name.trim()); };
</script>

{#snippet other()}<Cell icon="globe" label="Another"><Field placeholder="Europe/London" length={80} state={odd ? 'wrong' : undefined} message={odd ? 'Not a time zone, like Europe/London' : undefined} ondone={elsewhere} /></Cell>{/snippet}

<Picker icon="globe" {label} {line} {disabled} options={choices} more={other} bind:value={() => value, (to) => onchange(to as string)} />
