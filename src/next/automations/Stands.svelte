<!-- How one person stands and how much they may ask for, both worked out or set by hand. What Seerr says is asked for once their line is opened. -->
<script lang="ts">
  import { Cell, Field } from 'coastal';
  import Again from '../Again.svelte';
  import type { Kept } from './kept.svelte';
  import { days, inDays, levels, levelWord, quotaKinds, standsAt, watchedLine, type Quota, type Stands } from './words';
  let { one, kept, open = $bindable(false) }: { one: Stands; kept: Kept; open?: boolean } = $props();
  let quota = $state.raw<Quota | null>(), failed = $state(false);
  const still = $derived(!kept.view.may.change);
  const look = async () => { failed = false; try { quota = await kept.quota(one.id); } catch { failed = true; } };
  $effect(() => { if (open && quota === undefined && !failed) void look(); });
  const set = async (to: Parameters<Kept['setQuota']>[1]) => { await kept.setQuota(one, to); await look(); };
  /** What does not fit yet stays in the field, which says why. */
  const typed = (kind: (typeof quotaKinds)[number]['value'], text: string) => { if (/^\d{1,4}$/.test(text) && +text <= 1000 && +text !== quota?.counts[kind]) void set({ [kind]: +text }); };
</script>

{#snippet menu()}{#each levels as { value, label } (value)}<Cell {label} pressed={standsAt(one) === value} onclick={() => void kept.stand(one, value)} />{/each}{/snippet}
{#snippet details()}
  <Cell icon="userCheck" label="Standing" value={levelWord(standsAt(one))} line={one.byHand ? 'Set by hand' : undefined} onreset={one.byHand && !still ? () => void kept.stand(one, null) : undefined} menu={still ? undefined : menu} />
  {#if failed}<Again line="Seerr did not answer" onretry={() => void look()} />
  {:else if quota === undefined}<Cell icon="ticket" label="Asking Seerr" busy />
  {:else if quota === null}<Cell icon="ticket" label="No account in Seerr yet" />
  {:else if quota.free}<Cell icon="ticket" label="No limit in Seerr" line="They manage users there" />
  {:else}
    {#each quotaKinds as { value: kind, label, icon } (kind)}
      {#if still}<Cell {icon} {label} value={quota.counts[kind] ? `${quota.counts[kind]} ${days(quota.days[kind])}` : 'No limit'} />
      {:else}<Cell {icon} {label} line={quota.counts[kind] ? inDays(quota.days[kind]) : 'No limit'}><Field kind="number" required min={0} max={1000} value={`${quota.counts[kind]}`} ondone={(text) => typed(kind, text)} /></Cell>{/if}
    {/each}
    {#if quota.byHand || quota.changed}<Cell icon="retry" label="Back to how it was" line={quota.byHand ? 'Set by hand, so no automation changes it' : 'Before an automation changed it'} long disabled={still} onclick={() => void set(null)} />{/if}
  {/if}
{/snippet}

<Cell icon="user" art={one.avatar ?? undefined} label={one.name} line={one.byHand ? `${watchedLine(one)}, set by hand` : watchedLine(one)} value={levelWord(standsAt(one))} bind:open {details} />
