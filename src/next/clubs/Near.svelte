<!-- A friend of a friend, by their username. Who someone's friends are is theirs to say, so there is no list of them, and a name that is neither gets the same answer as none. -->
<script lang="ts">
  import { Button, Cell, Field } from 'coastal';
  import type { Near } from '#lib/clubs/model.js';
  import type { Hub } from '../hub/hub.svelte';
  let { hub, onfound }: { hub: Hub; onfound: (who: Near) => void } = $props();
  let name = $state(''), busy = $state(false), refused = $state<string>();
  export const ask = async () => {
    const who = name.trim();
    if (!who || busy) return;
    busy = true; refused = undefined;
    try { onfound(await hub.clubs.near(who)); name = ''; } catch (cause) { refused = cause instanceof Error ? cause.message : 'That did not work.'; } finally { busy = false; }
  };
</script>

<Cell icon="friends" label="A friend’s friend" line={refused}><Field bind:value={name} placeholder="Username" autocomplete="off" length={100} /><Button size="small" label="Ask" submit disabled={!name.trim()} {busy} /></Cell>
