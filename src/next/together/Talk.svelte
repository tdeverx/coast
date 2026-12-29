<!-- One conversation in the hub, whichever card opened it. The response contains only the lines the reader may read. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { Bubble, Button, Cell, Cells, Empty, Group, Lazy, Rating, Rows, Stack, Text, Waiting, Write } from 'coastal';
  import type { Word } from '#lib/social/words.js';
  import { useHub } from '../hub/hub.svelte';
  import { conversation } from './conversation.svelte';
  import type { Talk } from './model';
  import { face, lineOf, placeOf, reactions, waitingFor } from './words';
  let { topic }: { topic: Talk } = $props();
  const hub = useHub();
  const talk = untrack(() => conversation(topic));
  const title = $derived(topic.title);
  const user = $derived(hub.user());
  const you = $derived({ name: user?.username ?? 'You', art: user?.settings.profile?.avatar ?? undefined });
  const writing = $derived(topic.view === 'write');
  const review = $derived(talk.review);
  const theirs = $derived(!writing && review);
  const here = $derived(talk.data && placeOf(talk.data.here));
  const waiting = $derived(talk.data?.waiting[talk.data.workId] ?? 0);
  const about = $derived(writing ? 'Your review, for your friends' : theirs
    ? theirs.mine ? 'Your review' : `${theirs.username}’s review` : `You are at ${here}`);
  const hint = $derived(writing ? 'What you thought of it' : theirs
    ? theirs.mine ? 'Add to it' : `Answer ${theirs.username}` : `Comment at ${here}`);
  let feeling = $state<string>();
  const lines = $derived((talk.data?.words ?? []).filter(word => word.kind === 'comment').map((word, i, all) => ({
    word, place: !theirs && (!i || placeOf(all[i - 1]!.place) !== placeOf(word.place)) ? placeOf(word.place) : undefined,
  })));
  function open() {
    hub.close();
    void goto(title.href);
  }
  function react(word: Word, sign: string) {
    feeling = undefined;
    void talk.react(word, sign);
  }
</script>

{#snippet retry()}<Button icon="retry" label="Try again" onclick={talk.again} />{/snippet}
{#if talk.missing}
  <Empty icon="eyeOff" title="This conversation isn’t available" />
{:else if talk.data}
  <Stack>
    <Rows label="What it is about" notes={[{ id: title.id, big: true, title: title.name, line: about, faces: theirs ? [face(theirs)] : undefined, art: title.wide, open }]} />
    {#if writing}
      <Cells label="Your review">
        <Cell only label="Your stars">
          <Rating bind:value={() => talk.stars, value => void talk.rate(value)} disabled={talk.sending} />
        </Cell>
        {#if review?.body}<Cell icon="chat" label="You wrote" long line={review.body} />{/if}
      </Cells>
    {:else}
      {#if theirs}
        <Cells label={about}>
          <Cell only label={`${theirs.stars} stars`}><Rating value={theirs.stars ?? 0} disabled /></Cell>
          <Cell icon={theirs.sealed ? 'eyeOff' : 'chat'} label={theirs.sealed ? 'The words wait' : theirs.body ? `${theirs.username} wrote` : 'No words'}
            long line={theirs.sealed ? 'You read them once you have finished it.' : theirs.body ?? undefined} />
        </Cells>
      {/if}
      {#if lines.length}
        <Lazy label={theirs ? 'Answers' : 'Comments'} items={lines} key={one => one.word.id} onend={talk.more}>
          {#snippet children({ word, place })}
            <Stack gap="nest">
              {#if place}<Text quiet>{place}</Text>{/if}
              <Group down><Bubble line={lineOf(word)} {you} reactions={feeling === word.id ? reactions : undefined}
                onreact={sign => react(word, sign)} onclick={() => { feeling = feeling === word.id ? undefined : word.id; }} /></Group>
            </Stack>
          {/snippet}
        </Lazy>
      {/if}
      {#if waiting}<Text quiet>{waitingFor(waiting)}</Text>{/if}
    {/if}
    {#if talk.failed}{@render retry()}{/if}
    {#if !theirs || theirs.canReply}
      <Write {hint} first {reactions} onsend={talk.send} onreact={theirs ? sign => react(theirs, sign) : undefined} />
    {/if}
  </Stack>
{:else if talk.failed}
  <Empty icon="retry" title="This conversation couldn’t be reached">{@render retry()}</Empty>
{:else}
  <Waiting as="note" />
{/if}
