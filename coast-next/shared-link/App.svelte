<!-- What someone gets who opens a link to one movie, episode, comic or song, idea by idea. Whoever opens it has no account here, so there is no search, no menu and no pill, except in the last one. A bar at an end of the screen goes from one to the next. `#5` in the address is where a link can go. -->
<script lang="ts">
  import { Button, Caption, Card, Cell, Cells, Dock, Edge, Field, Frame, Hands, Hero, Page, Player, Rating, Rows, Section, Side, Stack, Stage, Stub, Surface, Swap, Text, screen, type Featured, type NoteContent } from '../../coastal';
  import real from 'virtual:shared';
  import PartyChat from '../chat/PartyChat.svelte';
  import { Talk } from '../chat/talk.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { Playback } from '../player/playback.svelte';
  import FullScreen from '../player/Whole.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { title } from '../search/brain/library';
  import SearchBar from '../search/SearchBar.svelte';
  import { alike, pageOf } from '../title/library';
  import { begin } from '../title/play';
  import TitlePage from '../title/TitlePage.svelte';
  import { given, others, sender, shown, sorts, toPlay, until, words, type Sort } from './given';
  import { ideas } from './ideas';

  const asked = new URLSearchParams(location.search), clean = asked.has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands(), talk = new Talk(() => []);
  provideBar(search);
  playback.subtitles = 'Off';
  $effect(() => hub.stop);
  const alone = $derived(screen.phone && search.open);
  let controls = $state(false), stands = $state(0), volume = $state(70), wide = $state(0), over = $state(false), high = $state(0), said = $state<NoteContent>();

  const numberIn = () => { const to = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === to) ? to : 1; };
  let number = $state(numberIn()), wants = $state<Sort>((asked.get('of') as Sort) ?? 'movie'), cased = $state(asked.get('case') ?? '');
  const idea = $derived(ideas.find((one) => one.number === number)!), fits = $derived(sorts.filter(({ value }) => !idea.for || idea.for.includes(value)));
  const sort = $derived(fits.some(({ value }) => value === wants) ? wants : fits[0]!.value), it = $derived(given[sort]);
  const which = $derived(idea.cases?.some(({ value }) => value === cased) ? cased : idea.cases?.[0]!.value);

  /** Nothing was pressed yet, in the one that opens in the player. */
  let begun = $state(false), opening = $state(false), trailer = $state(false), stars = $state(0), back = $state(''), called = $state(''), sent = $state(false);
  const waiting = $derived(number === 4 && !begun && playback.there);
  const go = (to: number) => { playback.stop(); hub.open = search.open = begun = trailer = sent = false; stars = 0; back = ''; number = ((to - 1 + ideas.length) % ideas.length) + 1; history.replaceState(null, '', `${location.search}#${number}`); scrollTo(0, 0); };
  $effect(() => { const hear = () => go(numberIn()); addEventListener('hashchange', hear); return () => removeEventListener('hashchange', hear); });
  $effect(() => { if (number !== 4 || begun) return; const what = toPlay(it); if (what) { playback.start({ ...what, paused: true }); playback.full(); } });
  /** What is read has no reader here, so it only says that it opens. */
  const play = () => { const what = toPlay(it); if (!what) { opening = true; setTimeout(() => { opening = false; }, 1500); return; } begun = true; playback.start(what); playback.full(); };

  const FIVE = 5 * 60 + 12;
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  let left = $state(9 * 60 + 40);
  $effect(() => { if (which !== 'minutes') return; left = 9 * 60 + 40; const tick = setInterval(() => { left = Math.max(0, left - 1); }, 1000); return () => clearInterval(tick); });
  const open = $derived(`Open until ${until(FIVE)}`), whole = $derived(it.sort === 'episode' ? `${it.of}, ${it.name}` : it.name);
  const skies: Record<string, Featured> = {
    closed: { id: 'closed', name: 'This link has closed', sky: 'dusk', story: 'Links only stay open for a while. Whoever sent it can make you a new one.' },
    wrong: { id: 'wrong', name: 'This page isn’t here', sky: 'fog', story: 'Part of the link may be missing. Open it again from the message it came in.' },
    full: { id: 'full', name: 'It’s full right now', sky: 'night', story: 'Everyone this link has room for is watching. Try again when someone leaves.' },
    failed: { id: 'failed', name: 'No answer', sky: 'overcast', story: 'The server it is on didn’t answer. Your link is fine.' },
  };
  const top = $derived<Featured>(number === 11 ? skies[which!]! : number === 9 ? shown(it, { note: which === 'hours' ? open : which === 'hour' ? 'Open for 42 more minutes' : `Closes in ${clock(left)}. Start now and you can finish it`, trailer: undefined })
    : number === 7 ? shown(it, { face: sender, story: `“${words[it.sort]}”`, note: open, trailer: undefined }) : shown(it, { note: open }));
  /** The sides, the card and the ticket stand on the picture itself, or on its colours. */
  const ground = $derived(({ 2: it.large ?? it.soft, 3: it.soft, 6: screen.phone ? it.tall : it.large ?? it.soft, 8: it.large ?? it.soft, 10: it.large ?? it.soft } as Record<number, string>)[number]);
  const told = $derived<NoteContent[]>(waiting ? [{ id: 'start', title: whole, line: open, actions: [{ text: it.does.label, icon: 'play', tone: 'success', run: play }] }]
    : playback.there ? [] : number === 6 ? [{ id: `sent ${sort}`, title: `${sender.name} sent you ${it.name}`, line: [it.sort === 'episode' && it.of, open].filter(Boolean).join(', '), faces: [sender], actions: [{ text: it.does.label, tone: 'success', run: play }] }] : []);
  /** Where the bar of this page is out of the way of what it shows. */
  const foot = $derived(number === 4 || number === 12);
  const beside = $derived([2, 8, 10].includes(number));
  const cast = $derived(real?.people ?? pageOf(it.id)?.page.people ?? []), page = $derived(pageOf(it.id)?.page ?? {}), theirs = $derived(title(it.id));
</script>

<svelte:window onkeydown={(event) => { if (number === 12) search.shortcut(event); if (event.target !== document.body || search.open || (playback.there && !waiting)) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet main(clear = true)}<Button material={clear ? 'clear' : 'glass'} tinted={!clear} icon={it.does.icon} label={number === 8 ? 'Play together' : it.does.label} busy={opening} whenBusy={{ label: 'Opening' }} onclick={play} />{/snippet}
{#snippet actions(one: Featured)}
  {#if one.sky}
    {#if one.id === 'failed' || one.id === 'full'}<Button material="clear" icon="refresh" label="Try again" busy={opening} whenBusy={{ label: 'Trying' }} onclick={() => { opening = true; setTimeout(() => { opening = false; }, 1500); }} />{:else}<Button material="clear" icon="arrow" label="Sign in" onclick={() => {}} />{/if}
  {:else}{@render main()}{#if number === 1 && it.sort === 'movie'}<Button bare material="none" icon="info" label="More about it" onclick={() => go(5)} />{/if}{/if}
{/snippet}
{#snippet hero()}<Hero full={number !== 5} hold={number === 5 && trailer ? 0 : undefined} titles={[top]} covered={playback.there} {actions} />{/snippet}
{#snippet content()}
  <Swap id={`${number} ${sort}`} what={{ number, it }}>
    {#snippet children({ number, it }, here)}
      {#if number === 12 && theirs}<TitlePage title={theirs} {page} alike={alike(theirs)} saved={(id) => search.later.includes(id)} covered={search.open || playback.there || !here} onplace={() => {}} onsave={(id) => { search.later = search.later.includes(id) ? search.later.filter((one) => one !== id) : [...search.later, id]; }} onplay={(...what) => { begin(playback, ...what); playback.full(); }} onopen={() => {}} />
      {:else if number === 5}
        <Page {hero}>
          {#if screen.narrow && it.story}<Section title="Story" list><Text as="p" role="read">{it.story}</Text></Section>{/if}
          {#if cast.length && it.sort === 'movie'}<Section title="Cast and crew" steps>{#each cast as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} art={art ?? undefined} />{/each}</Section>{/if}
          <Section title="About" list><Cells label="About the link">
            <Cell icon="clock" label="Open until" value={until(FIVE)} /><Cell icon="user" label="Just for you" line="Nobody sees where you are in it" /><Cell icon="arrow" label="Sign in" line="If you have Coast too" opens onclick={() => go(12)} />
          </Cells></Section>
        </Page>
      {:else if [1, 4, 7, 9, 11].includes(number)}<Page {hero} />{/if}
    {/snippet}
  </Swap>
{/snippet}

{#snippet stage()}
  {#if playback.there}<FullScreen {playback} covered={hub.open} under={said ? high : 0} {hands} bind:volume bind:controls bind:stands />
  {:else}<Stage art={ground}>
    {#if number === 3}<Dock at="center"><Stack center>
      <Card size={it.large ? 'large' : 'alone'} shape={it.large ? 'wide' : it.sort === 'song' ? 'square' : 'poster'} caption name={it.name} logo={it.logo} line={it.facts.slice(0, 4).join(', ')} art={it.large ?? it.tall} leads={it.large ? it.does : undefined} action={it.large ? undefined : { ...it.does, onclick: play }} onclick={play} />
      <Text quiet>{open}</Text>
    </Stack></Dock>{/if}
  </Stage>{/if}
{/snippet}
{#snippet side()}
  {#if number === 12}<HubSide {hub} first={playback.row} />
  {:else if beside}<Side label={number === 10 ? 'After the end' : 'Shared with you'} open={!playback.there} footed={number !== 10}>
    {#snippet foot()}{@render main(false)}{/snippet}
    <Stack>
      {#if number === 2}
        <Card size="alone" shape={it.sort === 'song' ? 'square' : 'poster'} name={it.name} art={it.tall} onclick={play} />
        <Stack gap="nest"><Text as="h1" role="title">{it.name}</Text><Text role="small" quiet>{[it.sort !== 'movie' && it.sort !== 'comic' && it.of, ...it.facts].filter(Boolean).slice(0, 5).join(', ')}</Text>{#if it.story}<Text as="p" role="read">{it.story}</Text>{/if}</Stack>
        <Cells label="About the link"><Cell icon="user" label="From" value={sender.name} /><Cell icon="clock" label="Open until" value={until(FIVE)} /></Cells>
        <Cells label="Coast"><Cell icon="user" label="Sign in" line="If you have Coast too" opens onclick={() => go(12)} /></Cells>
      {:else if number === 8}
        <Stack center><Stub day="Tonight" line="21:00" art={it.tall}><Card name={it.name} art={it.tall} onclick={play} /></Stub></Stack>
        <Rows label="Who is here" notes={others.map((one, i) => ({ id: one.name, title: one.name, line: i ? 'Just got here' : 'Has the controls', faces: [one] }))} />
        <Cells label="About tonight"><Cell icon="user" label="You are"><Field bind:value={called} note="Your name" /></Cell></Cells>
      {:else}
        <Text as="h1" role="title">What did you think?</Text>
        <Cells label="Your answer" message={sent ? `${sender.name} will hear.` : undefined}><Cell icon="star" label="Your stars" only><Rating bind:value={stars} disabled={sent} /></Cell><Cell icon="chat" label="Words"><Field bind:value={back} note="Optional" readonly={sent} /></Cell></Cells>
        <Stack across="wrap"><Button tinted icon="send" label={`Send to ${sender.name}`} disabled={!stars && !back} pressed={sent} whenOn={{ icon: 'check', label: 'Sent' }} onclick={() => (sent = true)} /><Button icon="replay" label="Watch again" onclick={play} /></Stack>
      {/if}
    </Stack>
  </Side>{/if}
{/snippet}
{#snippet bar()}{#if number === 12}<Dock at="top" shown={!hub.over && !over && !playback.whole} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/if}{/snippet}
{#snippet blur()}<Edge at="right" shade shown={beside ? !playback.there : hub.open} /><Edge at="bottom" by="focus" shade shown={!!said && !controls} above={!clean && foot} stands={high} />{/snippet}
{#snippet pill()}{#if number === 12}<Player playing={playback.playing} shown={!hub.open && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}><HubPill {hub} notes={[{ id: 'sent', title: `${sender.name} sent you this`, line: it.name, faces: [sender] }]} shown={!alone && (!playback.whole || controls || hub.open)} /></Player>{/if}{/snippet}
{#snippet player()}<PartyChat {hub} {talk} party={undefined} {playback} {hands} bind:volume shown={controls && !waiting} />{/snippet}
{#snippet list()}{#each ideas as { number: to, name } (to)}<Cell label={`${to}. ${name}`} pressed={to === number} onclick={() => go(to)} />{/each}{/snippet}
{#snippet cases()}{#each idea.cases ?? [] as { value, label } (value)}<Cell {label} pressed={value === which} onclick={() => (cased = value)} />{/each}{/snippet}
{#snippet kinds()}{#each fits as { value, label } (value)}<Cell {label} pressed={value === sort} onclick={() => { wants = value; begun = false; }} />{/each}{/snippet}
{#snippet toast()}
  <Caption notes={told} above={!clean && foot} aside={hub.open} waits={hands.shows} onleave={() => {}} bind:saying={said} bind:stands={high} />
  {#if !clean && (!playback.there || waiting) && !hub.open && !alone}<Dock at={foot ? 'bottom' : 'top'} wide><Stack center><Surface fit>
    <Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} />
    <Button label={screen.phone && (idea.cases || fits.length > 1) ? `Idea ${number}` : `${number}. ${idea.name}`} menu={list} />
    {#if idea.cases}<Button label={idea.cases.find(({ value }) => value === which)!.label} menu={cases} />{:else if fits.length > 1}<Button label={sorts.find(({ value }) => value === sort)!.label} menu={kinds} />{/if}
    <Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} />
  </Surface></Stack></Dock>{/if}
{/snippet}

<Frame {content} stage={playback.there || ground ? stage : undefined} {bar} {blur} hub={side} {pill} {player} {toast} />
