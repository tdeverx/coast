<!-- One thing you told: how far it is, whether it is right again for you, and what was said about it. -->
<script lang="ts">
  import { Button, Rows, Stack, Steps, Swap, Text, Waiting, clock, type Who } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import { saysOf } from '#lib/reports/model.js';
  import { shownOf } from '../titles';
  import { look, lookOf } from './look';
  import type { Reports } from './reports.svelte';
  import Talk from './Talk.svelte';
  import { placeAt, placeOf, stageOf, startOf, stepsOf, underOf } from './words';
  let { id, reports, you }: { id: string; reports: Reports; you?: Who } = $props();
  $effect(() => { void reports.open(id); });
  const page = $derived(reports.pages[id]), one = $derived(page ?? reports.one(id)), title = $derived(one && shownOf(one.item)), { keeper } = $derived(reports);
  let busy = $state(false);
  const say = async (action: 'good' | 'wrong') => { busy = true; try { await reports.step(id, action); } finally { busy = false; } };
</script>

{#if one && title}
  <Stack gap="section">
    <Stack>
      <Rows label="What it is about" notes={[{ id: one.id, big: true, title: saysOf(one), line: placeOf(one) ?? title.name, art: title.wide || undefined }]} />
      <Swap fit="high" id={one.stage} what={one}>{#snippet children(it)}<Stack>
        <Stack center gap="tight"><Text role="title">{stageOf(it, keeper)}</Text><Text quiet>{underOf(it)}</Text></Stack>
        {#if it.stage === 'fixed' && it.mine}<Stack gap="nest"><Button wide icon={lookOf(it)} label={it.moment === undefined ? 'Have a look' : `Watch from ${clock(startOf(it.moment)!)}`} onclick={() => look(it)} /><Button tinted wide tone="success" label="All good again" disabled={busy} onclick={() => void say('good')} /><Button tinted wide danger label="Still wrong" disabled={busy} onclick={() => void say('wrong')} /></Stack>
        {:else if it.stage === 'good' && it.mine}<Button wide label="Still wrong" disabled={busy} onclick={() => void say('wrong')} />{/if}
      </Stack>{/snippet}</Swap>
    </Stack>
    {#if one.stage !== 'no'}<Steps label="How far it is" at={placeAt(one)} steps={stepsOf(one, keeper)} />{/if}
    {#if page}<Talk lines={page.lines} {you} hint={keeper ? `Write to ${keeper}` : 'Write something'} onsend={(text) => reports.step(id, 'say', text)} />{/if}
  </Stack>
{:else if reports.gone.includes(id)}<Stack><Trouble stage="gone" what="report" line="It was taken back, or its title left your library." /></Stack>
{:else}<Stack><Waiting as="note" /><Waiting caption /></Stack>{/if}
