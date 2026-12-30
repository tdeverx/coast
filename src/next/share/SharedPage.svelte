<!--
  What someone gets who opens a shared link: the title's own page, and one side beside it for who sent it, for tonight and for who comes.
  Whoever opens it may have no account, so there is no search and no menu. Someone who has Coast and got it from a friend goes on to the title in their own library.
-->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import Viewport from '../Viewport.svelte';
  import { Avatar, Button, Caption, Edge, Frame, Hero, Page, Pill, Reel, Side, Stage, lasts, screen, softer, watchDevice, type Featured, type NoteContent } from 'coastal';
  import type { Beside } from 'coastal/studio';
  import type { VideoCrop } from '#lib/playback/crop.js';
  import type { MediaInsights } from '#lib/media/details.js';
  import { reader } from '#lib/reading/client.svelte.js';
  import { actionFeedback } from '#lib/ui/action-feedback.svelte.js';
  import { partOf } from '../card/film';
  import Asking from '../Asking.svelte';
  import Lost from '../Lost.svelte';
  import { told } from '../notes/told';
  import { softerOf } from '../pictures';
  import Tells from '../player/Beside.svelte';
  import { Playback } from '../player/playback.svelte';
  import { Talk } from '../player/talk.svelte';
  import Whole from '../player/Whole.svelte';
  import Book from '../reading/Book.svelte';
  import { Reading } from '../reading/reading.svelte';
  import { onDevice, wearThemes } from '../settings/themes.svelte';
  import type { Source } from '../title/source';
  import type { Act } from '../page/sheet';
  import Sheet from '../page/Sheet.svelte';
  import Top from '../page/Top.svelte';
  import { titled } from '../title/sheet.svelte';
  import LinkEnd from './LinkEnd.svelte';
  import LinkSide from './LinkSide.svelte';
  import { SharedLink } from './link.svelte';
  import { leaveSent } from './sent';
  import { callOf, coverOf, detailOf, named, shownOf, skyOf, untilOf } from './shown';

  softer.of = softerOf;
  wearThemes(onDevice());
  $effect(() => watchDevice());

  // What opens it stands in the address only until it was read. Loaded again before it was opened, it must not fall back to another link this browser once had.
  const said = new URLSearchParams(location.hash.slice(1)), token = said.get('invite') ?? undefined, me = page.data.user, own = page.url.searchParams.get('id') ?? undefined;
  const missing = !token && (said.has('invite') || location.hash === '#invitation');
  const playback = new Playback(), reading = new Reading(() => 'middle');
  const link = new SharedLink({ token, id: own, me: me ? { art: me.settings.profile?.avatar ?? undefined } : undefined }, {
    play: (work) => playback.media(work, { fromStart: true }),
    own: (work) => { leaveSent(work); location.replace(`/media/${work}`); },
    claimed: () => replaceState(location.pathname + location.search, page.state),
  });
  const talk = new Talk(link.place);
  onMount(() => {
    if (said.has('invite')) replaceState(`${location.pathname}${location.search}#invitation`, page.state);
    return link.begin(missing);
  });

  // What there is to say is said here: there is no Activity to keep it.
  let notes = $state.raw<NoteContent[]>([]);
  const leave = ({ id }: Pick<NoteContent, 'id'>) => { notes = notes.filter((one) => one.id !== id); };
  $effect(() => {
    told.by({ say: (note) => { notes = [note, ...notes.filter(({ id }) => id !== note.id)]; }, change: (note) => { notes = notes.map((one) => (one.id === note.id ? note : one)); }, leave, joined: () => {} });
    return () => told.by();
  });
  let heard = '';
  $effect(() => {
    const notice = actionFeedback.current;
    if (!notice || notice.id === heard) return;
    heard = notice.id;
    untrack(() => told.say({ icon: notice.kind === 'info' ? 'info' : 'warning', tone: notice.kind === 'info' ? undefined : 'danger', title: notice.text }));
  });

  const { card, sender, party } = $derived(link), over = $derived(playback.there || reading.there), up = $derived(link.ready && !over && !link.asks);
  $effect(() => { playback.given = card && { art: card.backdrop ?? coverOf(card), host: party && !link.host ? sender?.name ?? 'The host' : undefined }; });
  // At its end it asks how it was. A song has no end worth asking about: it is played again.
  let ended = '';
  $effect(() => {
    const { player, saving, sharedMode } = playback.engine, id = player.session?.id;
    if (!id || !sharedMode || player.role !== 'postplay' || saving || ended === id) return;
    ended = id;
    untrack(() => { playback.stop(); link.over(); });
  });
  // A book was read once someone closes it on its last page.
  let last = false;
  $effect(() => {
    if (reading.there) { last = reading.total > 1 && reading.now.page >= reading.total; return; }
    if (last && !reader.session) { last = false; untrack(link.over); }
  });
  /** The end stays drawn while it leaves. */
  let ends = $state(false);
  $effect(() => { if (link.asks) ends = true; });

  const does = $derived(link.reads ? { icon: 'book', label: 'Read' } as const : { icon: 'play', label: party ? 'Play together' : 'Play' } as const);
  const note = $derived(!card ? undefined : link.done ? 'Just finished' : party ? (link.runs && !link.host ? `${sender?.name ?? 'The host'} has started` : link.here ? 'Everyone is ready' : link.when ? `${link.when.day} at ${link.when.at}` : undefined) : `Open until ${untilOf(card.expiresAt, new Date(link.now))}`);
  const play = () => { if (link.starts) void link.play(); };
  /** What this link is for. */
  const main = $derived<Act>(party && !link.starts ? { icon: 'ticket', label: 'I’ll be there', pressed: link.coming, whenOn: { icon: 'check', label: 'You’re in' }, busy: link.busy, onclick: () => void link.come() }
    : { icon: link.done ? 'replay' : does.icon, label: !link.done ? does.label : link.reads ? 'Read again' : 'Watch again', busy: link.busy, whenBusy: { label: 'Opening' }, onclick: play });
  const sign = () => location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);

  const ask = async <T,>(path: string, signal?: AbortSignal) => { const answer = await fetch(`/api/share/${path}`, { signal }); if (!answer.ok) throw new Error('No answer'); return await answer.json() as T; };
  /** Where the page of the title gets what it says: only what the link gives away. */
  const yours: Source = {
    visits: true, get note() { return note; }, get main() { return [main]; },
    read: async () => detailOf(link.card!, link.cast), episodes: async () => [], scenes: async () => [],
    insights: async (id, source, signal) => named(await ask<MediaInsights | null>(`insights/${id}?source=${source}&page=1`, signal)),
    clips: async (id) => {
      const { url, crop } = await ask<{ url: string | null; crop?: VideoCrop | null }>(`hero/${id}`);
      const picture = link.card?.backdrop ?? link.card?.poster;
      part = partOf(crop);
      return url && picture ? [{ id: 'trailer', name: 'Trailer', url, picture: `${picture}?of=trailer`, crop: '' }] : [];
    },
    crop: async () => part,
  };
  let part: ReturnType<typeof partOf>;

  let news = $state(true);
  const arrived = $derived<NoteContent[]>(news && up && !link.open && !link.host && sender ? [{ id: 'from', title: party ? `${sender.name} invited you` : `${sender.name} sent you this`, line: party && link.when ? `${link.when.day} at ${link.when.at}` : card && callOf(card), faces: [sender], stays: lasts.read, open: () => { news = false; link.open = true; } }] : []);
  // Whoever closed the side still hears that it begins.
  let joins = $state(true);
  const begins = $derived<NoteContent[]>(joins && up && party && !link.open && !link.host && link.coming && link.starts && card ? [{ id: 'begins', title: link.runs ? `${sender?.name ?? 'The host'} has started` : link.here ? 'Everyone is ready' : 'It’s time', line: callOf(card), faces: link.people.filter((one) => !one.you), actions: [{ text: 'Join', tone: 'success', run: play }] }] : []);
  $effect(() => { document.title = card ? `${callOf(card)} · Coast` : 'Coast'; });
  /** The subtitles of what plays, while someone sets them. */
  let says = $state.raw<Beside>();
  let saying = $state.raw<NoteContent>(), stands = $state(0);
</script>

{#snippet hero()}
  {#if link.trouble}<Hero full titles={[skyOf(link.trouble)]}>
    {#snippet actions()}
      {#if link.trouble === 'failed' || link.trouble === 'full'}<Button material="clear" icon="retry" label="Try again" busy={link.busy} whenBusy={{ label: 'Trying' }} onclick={() => void link.look()} />
      {:else}<Button material="clear" icon={me ? 'home' : 'arrow'} label={me ? 'For You' : 'Sign in'} onclick={() => location.assign(me ? '/for-you' : '/login')} />{/if}
    {/snippet}
  </Hero>
  {:else if card && link.ready}<Hero full titles={[shownOf(card, note)]} covered={over || link.asks}>{#snippet actions(_: Featured)}<Top acts={{ main: [main] }} />{/snippet}</Hero>
  {:else}<Lost stage="loading" />{/if}
{/snippet}
{#snippet content()}{#if link.ready && card?.kind === 'movie'}<Sheet fill={titled(card.id, yours)} />{:else}<Page {hero} />{/if}{/snippet}

{#snippet film()}<Whole {playback} {talk} part="stage" covered={!!says && screen.narrow} beside={!!says && !screen.narrow} under={saying ? stands : 0} />{/snippet}
{#snippet book()}<Book {reading} />{/snippet}
{#snippet end()}<Stage art={card && (card.backdrop ?? coverOf(card))} label="How was it?" open={link.asks} onclose={link.leave} ongone={() => (ends = false)}>{#if card}<LinkEnd {link} onplay={play} />{/if}</Stage>{/snippet}
{#snippet side()}{#if link.card && link.shared}<LinkSide {link} shown={up} {does} onplay={play} onsign={me ? undefined : sign} />{/if}<Tells {playback} onbeside={(beside) => (says = beside)} />{#if playback.there}<Side label="Subtitles" open={!!says} onclose={says && screen.narrow ? says.gone : undefined} page={says} deeper={says?.further} preview={says?.preview} back={says?.further?.back ?? says?.gone}>{#snippet children()}{/snippet}</Side>{/if}<Asking />{/snippet}
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!saying && !playback.controls} {stands} art={saying?.art} /><Edge at="right" shade shown={!!says || (up && link.open)} />{/snippet}
{#snippet pill()}{#if link.card && link.shared}<Pill notes={arrived} onleave={() => (news = false)} label={link.open ? 'Close' : sender ? `From ${sender.name}` : 'About this link'} pressed={link.open} onclick={() => { news = false; link.open = !link.open; }} shown={up}>
  {#if link.open}<Button bare material="none" icon="close" label="Close" />{:else if sender}<Avatar {...sender} />{:else}<Button bare material="none" icon="link" label="About this link" />{/if}
</Pill>{/if}{/snippet}
{#snippet held()}<Whole {playback} {reading} {talk} you={link.people.find((one) => one.you) ?? link.you} part="pill" covered={!!says && screen.narrow} beside={!!says && !screen.narrow} aside={!!says || (up && link.open)} above={!over && saying ? stands : 0} shown={!link.asks} />{/snippet}
{#snippet toast()}<Caption notes={[...begins, ...notes]} above={reading.open ? reading.hands.high : playback.stands} aside={link.open && !screen.narrow} waits={playback.hands.shows} onleave={(one) => { if (one.id === 'begins') joins = false; else leave(one); }} bind:saying bind:stands />{/snippet}

<Reel bind:video={playback.engine.video} bind:audio={playback.engine.audio} bind:holder={playback.engine.host} name={playback.last?.title} tracks={playback.engine.tracks}
  film={playback.engine.listen.film} sound={playback.engine.listen.sound} ontrack={playback.engine.subtitleOutcome} oncues={playback.engine.updateCaptions} />
<Viewport />
<Frame {content} stage={playback.there ? film : reading.there ? book : ends ? end : undefined} {blur} hub={side} {pill} player={held} {toast} />
