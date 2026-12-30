<!-- For whoever looks after it: who has it, what Coast knows, ways to fix it from here, answers in one press, and what was said. -->
<script lang="ts">
  import { Button, Cell, Cells, Rows, Stack, Swap, Text, Waiting, clock, type Who } from 'coastal';
  import Trouble from '../Trouble.svelte';
  import { openStage, quickAnswers, saysOf } from '#lib/reports/model.js';
  import { change } from '#lib/ui/client.js';
  import { asker } from '../ask.svelte';
  import { told } from '../notes/told';
  import { when } from '../requests/words';
  import { shownOf } from '../titles';
  import type { Reports } from './reports.svelte';
  import Talk from './Talk.svelte';
  import { placeOf, together } from './words';
  let { id, reports, you, go }: { id: string; reports: Reports; you?: Who; go: (to: string) => void } = $props();
  $effect(() => { const wanted = id; void reports.open(wanted); void reports.readLinks(wanted); });
  const page = $derived(reports.pages[id]), one = $derived(page ?? reports.one(id)), title = $derived(one && shownOf(one.item)), links = $derived(reports.links[id]), facts = $derived(page?.facts);
  const screened = $derived(one?.category === 'screen'), movie = $derived(one?.item.kind === 'movie');
  /** Subtitles belong to a movie or an episode. */
  const finds = $derived(one?.about === 'subtitles' && screened && (movie || one.episode != null)), again = $derived(screened && one?.sign === 'wrong-details');
  let busy = $state(false);
  const run = async (task: () => Promise<unknown>) => { if (busy) return; busy = true; try { await task(); } finally { busy = false; } };
  const answer = (text: string) => run(() => reports.step(id, text === quickAnswers[0] ? 'look' : 'say', text));
  const refresh = () => run(async () => { try { await change(`media/${one!.part ?? title!.id}/refresh`, {}); } catch (cause) { told.failed('Looking it up', cause); return; } await reports.step(id, 'fixed', 'Looked everything up again'); });
  const copy = () => { asker.now = { title: 'Get another copy?', message: `${title!.name} and its files are deleted for everyone, and it is asked for again. This can’t be undone, and until the new one is here nobody can watch it.`, yes: 'Delete and ask again', danger: true, run: () => void run(() => reports.copy(id)) }; };
</script>

{#if one && title}
  <Stack gap="section">
    <Stack>
      <Rows label="What it is about" notes={[{ id: one.id, big: true, title: saysOf(one), line: placeOf(one) ?? title.name, art: title.wide || undefined }]} />
      <Rows label="Who has it" notes={[{ id: 'who', title: together(one), line: `Told ${when(one.at).replace(/^\D/, (letter) => letter.toLowerCase())}`, faces: one.people.map(({ name, avatar }) => ({ name, art: avatar ?? undefined })) }]} />
    </Stack>
    {#if page && facts}
      <Stack>
        <Cells title="What Coast knows">
          {#if one.moment !== undefined}<Cell icon="clock" label="Moment" value={clock(one.moment)} />{/if}
          {#if facts.file}<Cell icon="file" label="File" value={facts.file} />{/if}
          {#if one.about === 'subtitles' && facts.subtitles}<Cell icon="subtitles" label="Subtitles" value={facts.subtitles} />{/if}
          {#if facts.device}<Cell icon="phone" label="On" value={facts.device} />{/if}
          <Cell icon="server" label="Also in Seerr" value={{ yes: 'Yes', soon: 'On its way', no: 'No, only here' }[facts.seerr]} />
        </Cells>
        {#if page.answers && openStage(one.stage) && (finds || page.copies || again) || links?.arr || links?.seerr || links?.jellyfin}<Cells title="Fix it">
          {#if page.answers && openStage(one.stage)}
            {#if finds}<Cell icon="search" label="Find other subtitles" opens onclick={() => go(`find:${id}`)} />{/if}
            {#if page.copies}<Cell icon="retry" label="Get another copy" line="Deletes this one and asks again" opens disabled={busy} onclick={copy} />{/if}
            {#if again}<Cell icon="refresh" label="Look its details up again" disabled={busy} onclick={() => void refresh()} />{/if}
          {/if}
          {#if links?.arr}<Cell icon="external" label={`Open in ${links.arr.name}`} href={links.arr.url} away />{/if}
          {#if links?.seerr}<Cell icon="external" label="Open in Seerr" href={links.seerr} away />{/if}
          {#if links?.jellyfin}<Cell icon="external" label="Open in Jellyfin" href={links.jellyfin} away />{/if}
        </Cells>{/if}
      </Stack>
    {/if}
    {#if page?.answers}
      {#if openStage(one.stage)}<Cells title="Say">{#each quickAnswers as text (text)}<Cell icon="send" label={text} disabled={busy} onclick={() => void answer(text)} />{/each}</Cells>{/if}
      <Talk lines={page.lines} {you} hint="Write to everyone who has it" onsend={(text) => reports.step(id, 'say', text)} />
      <Swap fit="high" id={openStage(one.stage) ? 'open' : one.stage} what={one}>{#snippet children(it)}
        {#if openStage(it.stage)}<Stack gap="nest"><Button tinted wide tone="success" label="It’s fixed" disabled={busy} onclick={() => void run(() => reports.step(id, 'fixed', 'Fixed, have a look'))} /><Button tinted wide danger label="Can’t be fixed" disabled={busy} onclick={() => go(`why:${id}`)} /></Stack>
        {:else}<Rows label="Answered" notes={[{ id: 'done', title: it.stage === 'no' ? 'Can’t be fixed' : it.stage === 'good' ? 'All good again' : 'Fixed', line: it.stage === 'good' ? 'Someone who has it checked' : it.many > 1 ? 'All of them hear about it' : 'They hear about it', icon: it.stage === 'no' ? 'close' : 'check', tone: it.stage === 'no' ? 'danger' : 'success', actions: [{ text: 'Undo', icon: 'undo', run: () => void run(() => reports.step(id, 'back')) }] }]} />{/if}
      {/snippet}</Swap>
    {:else if page}<Text as="p" quiet>You can look at reports, and someone else answers them.</Text>{/if}
  </Stack>
{:else if reports.gone.includes(id)}<Stack><Trouble stage="gone" what="report" line="It was taken back meanwhile." /></Stack>
{:else}<Stack><Waiting as="note" /><Waiting caption /></Stack>{/if}
