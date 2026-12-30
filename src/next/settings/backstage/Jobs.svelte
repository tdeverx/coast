<!-- Every job Coast has for itself that failed, waits or goes on: why, since when and what comes next, and what can be done about all of a kind at once. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import type { TaskControlAction, TaskControlCommand } from '#lib/providers/task-control.js';
  import { randomId } from '#lib/random-id.js';
  import { api } from '#lib/ui/client.js';
  import { jobOutcome } from '#lib/ui/queue.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { many } from '../../when';
  import { countOf, doneOf, everyOne, lotsOf, mayOf, nameOf, waitOf, whenOf, whereOf, wordOf, wrongOf, type Job } from './jobs';
  import { Reading } from './reading.svelte';
  import Until from './Until.svelte';
  let { still }: { /** Only to look at. */ still: boolean } = $props();
  const jobs = new Reading<Job[]>('queue/tasks');
  /** by hand: as often as what goes on is asked for, in milliseconds */
  $effect(() => jobs.watch(10_000));
  let open = $state<string>(), busy = $state<string>();
  const lots = $derived(lotsOf(jobs.now ?? [])), keyOf = ({ kind, instanceId, state }: Job) => `${kind} ${instanceId ?? ''} ${state}`;
  const icons = { retry: 'retry', promote: 'rising', cancel: 'close' } as const;

  async function does(job: Job, action: TaskControlAction) {
    if (busy) return;
    // One that waits to be tried again isn't among those that failed, so it is asked for by itself.
    const all = job.state === 'pending' && action === 'retry' ? undefined : everyOne({ kind: job.kind, instanceId: job.instanceId ?? null, action, state: job.state === 'failed' ? 'failed' : 'pending' }, (path, body) => api<TaskControlCommand>(path, body), randomId);
    const run = async () => {
      busy = keyOf(job);
      try { const done = all ? await all() : (await api(`queue/${job.id}/retry`, {}), { updated: 1, skipped: 0 }); told.say({ icon: done.updated ? 'check' : 'info', tone: done.updated ? 'success' : undefined, ...doneOf(action, done) }); }
      finally { busy = undefined; void jobs.load(true); }
    };
    try { await run(); } catch (cause) { told.failed('Your change to the jobs', cause, run); }
  }
  const ask = (job: Job, action: TaskControlAction) => {
    if (action !== 'cancel') return void does(job, action);
    const count = countOf(job);
    asker.now = { title: count > 1 ? `Cancel ${many(count, 'job')}?` : 'Cancel this job?', message: `${nameOf(job)}: what it was meant to do is left out. This can’t be undone.`, yes: 'Cancel it', danger: true, run: () => void does(job, action) };
  };
</script>

<Until stage={jobs.stage} what="The jobs" again={() => void jobs.load()}>
  <Stack>
    {#each lots as { id, title, jobs } (id)}
      <Cells {title}>{#each jobs as job (keyOf(job))}{@const key = keyOf(job)}{@const wrong = wrongOf(job)}
        <Cell icon={id === 'failed' ? 'warning' : id === 'waiting' ? 'hourglass' : 'refresh'} tone={id === 'failed' ? 'danger' : undefined} label={nameOf(job)} line={wrong ?? waitOf(job) ?? jobOutcome(job)?.replaceAll(' · ', ', ')} value={whenOf(job)} busy={busy === key} bind:open={() => open === key, (on) => (open = on ? key : undefined)}>{#snippet details()}
          <Cell icon="server" label={whereOf(job) || 'Coast'} />
          {#if wrong}<Cell icon="info" label="What went wrong" line={wrong} long />{/if}
          {#if job.state === 'pending'}<Cell icon="hourglass" label="Waits" line={waitOf(job)} long />{/if}
          {#if job.attempts}<Cell icon="retry" label="Tried" value={many(job.attempts, 'time')} />{/if}
          {#if !still}{#each mayOf(job) as action (action)}<Cell icon={icons[action]} label={wordOf(action, countOf(job))} danger={action === 'cancel'} disabled={!!busy} onclick={() => ask(job, action)} />{/each}{/if}
        {/snippet}</Cell>
      {/each}</Cells>
    {:else}<Cells label="Jobs"><Cell icon="moon" label="Nothing waits" /></Cells>{/each}
  </Stack>
</Until>
