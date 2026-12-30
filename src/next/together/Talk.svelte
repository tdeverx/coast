<!-- One conversation in the hub, whichever card opened it. The response contains only the lines the reader may read. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { Bubble, Cell, Cells, Group, Lazy, Rating, Rows, Stack, Text, Waiting, Write } from 'coastal';
  import Again from '../Again.svelte';
  import Trouble from '../Trouble.svelte';
  import type { Word } from '#lib/social/words.js';
  import { asker } from '../ask.svelte';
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
  let field = $state<ReturnType<typeof Write>>();
  let draft = $state('');
  let choice = $state<{ id: string; edit: true; draft: string } | { id: string; edit: false; name: string }>();
  const hint = $derived(choice ? choice.edit ? 'Edit your comment' : `Answer ${choice.name}` : writing ? 'What you thought of it' : theirs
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
  function choose(word: Word, edit = false) {
    if (talk.sending || choice?.edit) return;
    feeling = undefined;
    choice = edit ? { id: word.id, edit: true, draft: word.body ?? '' } : { id: word.id, edit: false, name: word.username };
    void field?.focus();
  }
  function cancel() {
    choice = undefined;
  }
  async function send(text: string) {
    const to = choice;
    if (!to) return talk.send(text);
    const written = to.edit ? to.draft : draft;
    const saved = await (to.edit ? talk.edit(to.id, text) : talk.send(text, to.id));
    if (saved && to === choice && written === (to.edit ? to.draft : draft)) cancel();
    return saved;
  }
  function remove(word: Word) {
    feeling = undefined;
    const review = word.kind === 'review';
    asker.now = {
      title: review ? 'Delete your review text?' : 'Delete this comment?',
      message: review ? 'Your stars and any replies stay. You can’t get the words back.'
        : 'Your words go away for everyone. Replies stay where they are. This can’t be undone.',
      yes: 'Delete', danger: true,
      run: () => void talk.remove(word).then(removed => { if (removed && choice?.id === word.id) cancel(); }),
    };
  }
</script>

{#snippet erase(word: Word)}
  {#if word.mine && word.body}<Cell icon="trash" label="Delete review text" danger onclick={() => remove(word)} />{/if}
{/snippet}
{#if talk.missing}
  <Trouble stage="gone" what="conversation" line="It was taken down, or is not shared with you." />
{:else if talk.data}
  <Stack>
    <Rows label="What it is about" notes={[{ id: title.id, big: true, title: title.name, line: about, faces: theirs ? [face(theirs)] : undefined, art: title.wide, open }]} />
    {#if writing}
      <Cells label="Your review">
        <Cell only label="Your stars">
          <Rating bind:value={() => talk.stars, value => void talk.rate(value)} disabled={talk.sending} />
        </Cell>
        {#if review?.body}<Cell icon="chat" label="You wrote" long line={review.body} />{@render erase(review)}{/if}
      </Cells>
    {:else}
      {#if theirs}
        <Cells label={about}>
          <Cell only label={`${theirs.stars} stars`}><Rating value={theirs.stars ?? 0} disabled /></Cell>
          <Cell icon={theirs.sealed ? 'eyeOff' : 'chat'} label={theirs.sealed ? 'The words wait' : theirs.body ? `${theirs.username} wrote` : 'No words'}
            long line={theirs.sealed ? 'You read them once you have finished it.' : theirs.body ?? undefined} />
          {@render erase(theirs)}
        </Cells>
      {/if}
      {#if lines.length}
        <Lazy label={theirs ? 'Answers' : 'Comments'} items={lines} key={one => one.word.id} onend={talk.more}>
          {#snippet children({ word, place })}
            <Stack gap="nest">
              {#if place}<Text quiet>{place}</Text>{/if}
              <Group down><Bubble line={lineOf(word)} {you} reactions={feeling === word.id ? reactions : undefined}
                onreply={word.canReply && !choice?.edit ? () => choose(word) : undefined}
                onedit={word.mine && !choice?.edit ? () => choose(word, true) : undefined}
                onremove={() => remove(word)}
                onreact={sign => react(word, sign)} onclick={() => { feeling = feeling === word.id ? undefined : word.id; }} /></Group>
            </Stack>
          {/snippet}
        </Lazy>
      {/if}
      {#if waiting}<Text quiet>{waitingFor(waiting)}</Text>{/if}
    {/if}
    {#if talk.failed}<Cells label="The rest"><Again what="The rest" onretry={talk.again} /></Cells>{/if}
    {#if talk.wrong}<Text quiet>{talk.wrong}</Text>{/if}
    {#if !theirs || theirs.canReply}
      <Write bind:this={field} {hint} first stays {reactions} onsend={send} editing={choice?.edit} oncancel={choice ? cancel : undefined}
        bind:draft={() => choice?.edit ? choice.draft : draft, value => { if (choice?.edit) choice.draft = value; else draft = value; }}
        onreact={theirs && !choice ? sign => react(theirs, sign) : undefined} />
    {/if}
  </Stack>
{:else if talk.failed}
  <Trouble what="This conversation" onretry={talk.again} />
{:else}
  <Waiting as="note" />
{/if}
