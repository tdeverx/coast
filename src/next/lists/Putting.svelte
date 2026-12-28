<!-- What stands at the foot while a list is made and the sidebar is put away: what it is called, how many are in it, the way back to it, and the way out. -->
<script lang="ts">
  import { Button, Dock, Stack, Swap } from 'coastal';
  import { asker } from '../ask.svelte';
  import { making } from './making.svelte';
  let { above = false }: { /** Leaves the strip along the bottom free, for the player. */ above?: boolean | number } = $props();
  const out = () => { if (making.id || !making.entries.length) making.stop(); else asker.now = { title: 'Throw this list away?', message: 'It isn’t made yet, so nothing of it stays.', yes: 'Throw away', danger: true, run: making.stop }; };
</script>

<Dock at="bottom" {above}><Stack center>
  <Swap fit stands="middle" id={making.on && !making.shown ? 'putting' : undefined} what={(making.on && !making.shown) || undefined}>
    {#snippet children()}
      <Stack across>
        <Button icon="list" label={`${making.name.trim() || 'New list'}, ${making.entries.length}`} onclick={() => making.show?.()} />
        <Button bare icon={making.id ? 'check' : 'close'} label={making.id ? 'Done' : 'Throw this list away'} onclick={out} />
      </Stack>
    {/snippet}
  </Swap>
</Stack></Dock>
