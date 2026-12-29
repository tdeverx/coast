<!-- The PIN of a profile: on with four digits, or off. Goes in `Cells`. What it is, nobody gets to see again. -->
<script lang="ts">
  import { Cell, Field, Swap, Switch } from 'coastal';
  import { isPin, type Lock } from './living';
  let { locked, line, keeps, disabled = false, onset }: {
    locked: boolean;
    /** What it means that there is none. */
    line?: string;
    /** Why it can't be off. A new PIN still can. */
    keeps?: string;
    disabled?: boolean;
    onset: (lock: Lock) => void;
  } = $props();
  /** Turned on, and waiting for its digits. */
  let wants = $state(false), pin = $state('');
  const on = $derived(locked || wants);
  const turn = (to: boolean) => { pin = ''; wants = to && !locked; if (!to && locked) onset({ locked: false }); };
  const done = (text: string) => { if (!isPin(text)) return; onset({ locked: true, pin: text }); pin = ''; wants = false; };
</script>

<Cell icon="shield" label="Ask for a PIN" line={keeps ?? (on ? undefined : line)} long disabled={disabled || (locked && !!keeps)}><Switch label="Ask for a PIN" bind:on={() => on, turn} /></Cell>
<Swap id={on ? 'pin' : undefined} what={on || undefined}>{#snippet children()}
  <Cell icon="key" label={locked ? 'New PIN' : 'PIN'} {disabled}><Field kind="password" autocomplete="off" length={4} pattern={'[0-9]{4}'} placeholder={locked ? 'Set' : 'Four digits'} state={pin && !isPin(pin) ? 'info' : undefined} message={pin && !isPin(pin) ? 'Four digits' : undefined} bind:value={pin} ondone={done} /></Cell>
{/snippet}</Swap>
