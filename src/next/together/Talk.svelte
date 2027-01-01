<!-- One conversation in the hub, whichever card opened it. The response contains only the lines the reader may read. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { Bubble, Cell, Cells, Group, Lazy, Rating, Rows, Stack, Text, Waiting, Write } from 'coastal';
  import Again from '../Again.svelte';
  import Trouble from '../Trouble.svelte';
  import type { Word } from '#lib/social/words.js';
  import { asker } from '../ask.svelte';
  import { iconOf } from '../pictures';
  import { useHub } from '../hub/hub.svelte';
  import { conversation } from './conversation.svelte';
  import { about as topicOf, type Talk } from './model';
  import { shownOf } from '../titles';
  import { lately } from '../when';
  import { face, faces, lineOf, placeOf, reactions, waitingFor } from './words';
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
  /** In a club: who is in it, and for its group chat what else is said there. */
  const club = $derived(topic.view === 'club' || topic.view === 'chat' ? topic.club : undefined), chats = $derived(topic.view === 'chat');
  const inClub = $derived(club && hub.clubs.of(club.id));
  const waiting = $derived(talk.data?.waiting[talk.data.workId] ?? 0);
  const about = $derived(writing ? 'Your review, for your friends' : theirs
    ? theirs.mine ? 'Your review' : `${theirs.username}’s review` : chats ? 'Group chat' : club ? `${club.name}. You are at ${here}` : `You are at ${here}`);
  let field = $state<ReturnType<typeof Write>>();
  let draft = $state('');
  let choice = $state<{ id: string; edit: true; draft: string } | { id: string; edit: false; name: string }>();
  const hint = $derived(choice ? choice.edit ? chats ? 'Edit your message' : 'Edit your comment' : `Answer ${choice.name}` : writing ? 'What you thought of it' : theirs
    ? theirs.mine ? 'Add to it' : `Answer ${theirs.username}` : chats ? `Say something to ${title.name}` : `Comment at ${here}`);
  let feeling = $state<string>();
  /** Over the first line of each: how far into the title it was said, or on which day. */
  const over = (word: Word) => { if (!chats) return placeOf(word.place); const day = lately(word.createdAt).replace(/^on /, ''); return day[0]!.toUpperCase() + day.slice(1); };
  const lines = $derived((talk.data?.words ?? []).filter(word => word.kind === 'comment').map((word, i, all) => ({
    word, place: !theirs && (!i || over(all[i - 1]!) !== over(word)) ? over(word) : undefined,
  })));
  // A chat opens at its end, and stays there while more is said. Whoever reads further up stays where they are.
  let scroller = $state<HTMLElement>(), last = '', under = 0, ends = false;
  const near = () => !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < scroller.clientHeight / 2;
  const toEnd = () => scroller?.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
  /** What was only guessed has its real height now, so the end is a bit further. */
  const laid = () => { if (!chats || !ends) return; if (near()) toEnd(); else ends = false; };
  $effect.pre(() => {
    const newest = lines.at(-1)?.word, first = !last;
    if (!chats || !newest || newest.id === last) return;
    const goes = first || newest.mine || untrack(near);
    last = newest.id;
    if (goes) { ends = true; void tick().then(toEnd); }
    if (club) untrack(() => hub.clubs.seen(club.id));
  });
  /** What came before goes in above, and what is read stays where it is. */
  async function earlier() {
    ends = false;
    under = scroller ? scroller.scrollHeight - scroller.scrollTop : 0;
    await talk.more();
    await tick();
    scroller?.scrollTo({ top: scroller.scrollHeight - under, behavior: 'instant' });
  }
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
      title: review ? 'Delete your review text?' : chats ? 'Delete this message?' : 'Delete this comment?',
      message: review ? 'Your stars and any replies stay. You can’t get the words back.'
        : chats ? 'It goes away for everyone. This can’t be undone.' : 'Your words go away for everyone. Replies stay where they are. This can’t be undone.',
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
    <Rows label="What it is about" notes={[{ id: title.id, big: true, title: title.name, line: about, faces: theirs ? [face(theirs)] : chats && inClub ? faces(inClub.members) : undefined, art: title.wide, open }]} />
    {#if chats && inClub?.now.length}
      <Cells label="What you are on">{#each inClub.now as { track, title: one } (track)}{@const shown = shownOf(one)}<Cell art={shown.tall || undefined} icon={iconOf(shown.kind)} label={`Comments on ${shown.name}`} opens onclick={() => hub.talk({ view: 'club', club: club!, track, title: topicOf(shown) }, topic)} />{/each}</Cells>
    {/if}
    {#if chats && talk.data.more}<Cells label="Before"><Cell icon="history" label="Earlier" onclick={earlier} /></Cells>{/if}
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
        <Lazy bind:scroller label={theirs ? 'Answers' : chats ? 'Messages' : 'Comments'} items={lines} key={one => one.word.id} onlaid={laid} onend={chats ? undefined : () => void talk.more()}>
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
      {#if chats && !lines.length}<Text quiet>Nobody has said anything yet</Text>{/if}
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
