<!-- How fast this server is: a test that can be started, and what the ones before found. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import type { listBenchmarks } from '#lib/benchmarks/service.server.js';
  import { api } from '#lib/ui/client.js';
  import { told } from '../../notes/told';
  import { Reading } from './reading.svelte';
  import { memoryOf, stateOf, stepsOf, troubleOf, whenOf } from './tests';
  import Until from './Until.svelte';
  const tests = new Reading<Awaited<ReturnType<typeof listBenchmarks>>>('admin/benchmarks');
  const going = $derived(!!tests.now?.activeId);
  /** by hand: a test takes seconds, so while one goes it is asked for this often, in milliseconds */
  $effect(() => tests.watch(2000, () => going));
  let busy = $state(false), open = $state<string>();
  const start = async () => {
    busy = true;
    try { await api('admin/benchmarks', {}); await tests.load(true); } catch (cause) { told.failed('The speed test', cause); } finally { busy = false; }
  };
</script>

<Until stage={tests.stage} what="The speed tests" again={() => void tests.load()}>
  <Stack>
    <Cells label="Speed test" message="It reads from Coast’s own database for up to 30 seconds and changes nothing."><Cell icon="speed" label={going ? 'A test goes on' : 'Test it now'} busy={busy || going} onclick={() => void start()} /></Cells>
    {#if tests.now?.runs.length}<Cells title="Before">
      {#each tests.now.runs as run (run.id)}{@const steps = stepsOf(run)}
        <Cell icon={run.state === 'failed' ? 'warning' : 'history'} tone={run.state === 'failed' ? 'danger' : undefined} label={whenOf(run)} line={troubleOf(run)} value={stateOf(run)} bind:open={() => open === run.id, (on) => (open = on ? run.id : undefined)} details={steps.length ? details : undefined} />
        {#snippet details()}
          {#each steps as { id, name, took, than } (id)}<Cell icon="clock" label={name} line={than} value={took} />{/each}
          <Cell icon="server" label="Memory at most" value={memoryOf(run)} />
        {/snippet}
      {/each}
    </Cells>{/if}
  </Stack>
</Until>
