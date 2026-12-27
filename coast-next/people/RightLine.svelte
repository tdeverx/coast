<!-- One thing someone can or cannot do, the same line for a group and for one person. -->
<script lang="ts">
  import { Cell, Picker, Switch } from '../../coastal';
  import type { Right, Value } from './access';
  let { right, value, line, most, disabled = false, onreset, onchange }: {
    right: Right; value: Value;
    /** Why it is that, when it is not simply what the group says. */
    line?: string;
    /** Whether one of the choices can be had at all. */
    most?: (value: string) => boolean;
    disabled?: boolean;
    onreset?: () => void;
    onchange: (value: Value) => void;
  } = $props();
  const { label, icon, options, several } = $derived(right), onOff = $derived(!several && options.length === 2 && options[1].value === 'on');
</script>

{#if onOff}<Cell {icon} {label} {line} {onreset} disabled={disabled || most?.('on') === false}><Switch bind:on={() => value === 'on', (on) => onchange(on ? 'on' : 'off')} /></Cell>
{:else}<Picker {icon} {label} {line} {onreset} {disabled} options={options.map((option) => ({ ...option, disabled: most?.(option.value) === false }))} all={several?.all} empty={several?.empty} bind:value={() => value, (next) => onchange(next!)} />{/if}
