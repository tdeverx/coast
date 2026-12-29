<!-- One of your requests: its picture gets sharper the nearer it is, and under it stands who did what and when. -->
<script lang="ts">
  import { Button, Card, Empty, Media, Stack, Steps, Text, Waiting } from 'coastal';
  import type { RequestEntry } from '#lib/media/request-pages.js';
  import { api } from '#lib/ui/client.js';
  import { plays } from '../plays.svelte';
  import { shownOf } from '../titles';
  import type { Requests } from './requests.svelte';
  import { bumpOf, clearOf, isOut, placeOf, stageOf, stages, stepsOf, whatOf } from './words';
  let { id, requests, go, onout }: { id: string; requests: Requests; go: (to: string) => void; onout: () => void } = $props();
  /** One from longer ago is not in the list, and one that was cancelled stays on its page while that leaves. */
  let before = $state.raw<RequestEntry>(), gone = $state(false);
  const listed = $derived(requests.own?.find((one) => one.id === id)), one = $derived(listed ?? before);
  $effect(() => { if (listed) before = listed; });
  $effect(() => { const wanted = id; if (!requests.own?.some((one) => one.id === wanted) && requests.mine && before?.id !== wanted) api<RequestEntry>(`requests/${wanted}`, undefined, 'GET').then((entry) => { before = entry; }, () => { gone = true; }); });
  const moves = $derived(requests.moves[id]), stage = $derived(one ? stageOf(one, moves) : 0), title = $derived(one && shownOf(one.item)), bump = $derived(one && bumpOf(one, moves));
  let busy = $state(false);
</script>

<Stack>
  {#if one && title}
    <Card size="alone" shape="poster" name={title.name}>{#snippet picture()}<Media name={title.name} art={title.talls} clear={clearOf(one, moves)} />{/snippet}</Card>
    <Stack center gap="tight"><Text role="title">{isOut(one) ? 'Not this time' : stages[stage]}</Text><Text quiet>{isOut(one) && one.answer?.reason ? one.answer.reason : whatOf(one)}</Text></Stack>
    {#if stage === 3}<Button tinted wide tone="success" icon="play" label="Play" onclick={() => void plays.media(one.item.id)} />
    {:else if bump || stage === 0 && !isOut(one)}<Stack across gap="nest" center>{#if bump}<Button icon="send" label="Bump" disabled={!bump.can} {busy} onclick={async () => { busy = true; try { await requests.bump(id); } finally { busy = false; } }} />{/if}{#if stage === 0 && !one.joined}<Button label="Change" onclick={() => go(`change:${id}`)} />{/if}{#if stage === 0}<Button tinted danger label="Cancel" onclick={() => { void requests.cancel([id]); onout(); }} />{/if}</Stack>
      {#if bump?.line}<Stack center><Text quiet>{bump.line}</Text></Stack>{/if}{/if}
    {#if !isOut(one)}<Steps label="How far it is" at={placeOf(one, moves)} steps={stepsOf(one, moves)} />{/if}
  {:else if gone}<Empty icon="info" title="This request is gone" line="It was cancelled, or its title left your library." />
  {:else}<Waiting />{/if}
</Stack>
