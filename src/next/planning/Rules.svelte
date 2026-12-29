<!-- How a party keeps together once it plays, as lines under Advanced. The same for one that is planned and one that is on. -->
<script lang="ts">
  import { Cell, Picker, Switch } from 'coastal';
  import type { PartyRules } from '#lib/planning/parties.js';
  let { rules, reads = false, onchange }: { rules: PartyRules; /** It is a book, so there is nothing to wait for but the host. */ reads?: boolean; onchange: (changed: Partial<PartyRules>) => void } = $props();
  const behind = [{ value: 'wait', label: 'Everyone waits' }, { value: 'alone', label: 'They catch up' }];
  const drops = [{ value: 'transfer', label: 'New host' }, { value: 'wait', label: 'Everyone waits' }, { value: 'continue', label: 'Goes on a minute' }];
</script>

{#if !reads}
  <Cell icon="checkCircle" label="Start when all are ready"><Switch label="Start when all are ready" bind:on={() => rules.ready, (ready) => onchange({ ready })} /></Cell>
  <Picker icon="hourglass" label="If someone lags" options={behind} bind:value={() => (rules.waits ? 'wait' : 'alone'), (to) => onchange({ waits: to === 'wait' })} />
{/if}
<Picker icon="broadcast" label="If host drops" options={drops} bind:value={() => rules.drops, (to) => onchange({ drops: to as PartyRules['drops'] })} />
