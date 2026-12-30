<!-- For whoever asks for things: how they stand, and which of their requests wait and why. Stands under the list of all they asked for. Only ever their own. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Stack } from 'coastal';
  import Again from '../Again.svelte';
  import { api } from '#lib/ui/client.js';
  import { earned, inDays, levelWord, quotaKinds, whyYours, type Level, type Quota } from './words';
  let { onopen }: { /** Opens the page of one that waits, where there is one. */ onopen?: (id: string) => (() => void) | undefined; } = $props();
  type Mine = { level: Level; watched: number; of: number; held: { id: string; why: string; title: string; titleId: string }[] };
  let mine = $state.raw<Mine>(), failed = $state(false), quota = $state.raw<Quota | null>();
  /** Seerr is asked beside the rest, so nothing waits for it. When it does not answer, nothing is said about it. */
  const ask = async () => { try { const said = await api<Quota | { ok: true }>('automations/quota', undefined, 'GET'); quota = 'counts' in said ? said : null; } catch { quota = null; } };
  const load = async () => { failed = false; try { mine = await api<Mine>('automations/standing', undefined, 'GET'); } catch { failed = true; } };
  $effect(() => untrack(() => { void load(); void ask(); }));
</script>

<Stack>
  {#if mine}
    {#if mine.held.length}<Cells title="Waiting">
      {#each mine.held as one (one.id)}{@const open = onopen?.(one.id)}<Cell icon="ticket" label={one.title} line={whyYours(one.why)} opens href={open ? undefined : `/media/${one.titleId}`} onclick={open} />{/each}
    </Cells>{/if}
    <Cells title="Your standing" message="Watch what you ask for, and you can ask for more.">
      <Cell icon="userCheck" label={levelWord(mine.level)} value={mine.of ? `${mine.watched} of ${mine.of} watched` : undefined} />
    </Cells>
    {#if quota && !quota.free && (quota.counts.movie || quota.counts.tv)}<Cells title="What you can ask for" message={earned(quota)}>
      {#each quotaKinds as { value: kind, label, icon } (kind)}<Cell {icon} {label} line={quota.counts[kind] ? inDays(quota.days[kind]) : undefined} value={quota.counts[kind] ? `${quota.left[kind]} of ${quota.counts[kind]} left` : 'No limit'} />{/each}
    </Cells>{/if}
  {:else if failed}<Cells label="Your requests"><Again onretry={() => void load()} /></Cells>
  {:else}<Cells label="Your requests"><Cell icon="ticket" label="Looking" busy /></Cells>{/if}
</Stack>
