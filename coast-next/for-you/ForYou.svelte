<!-- For You, bones only. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Button, Caption, Cell, Dialog, Dock, Edge, Frame, Hero, Media, Page, Player, Section, Stack, Stage, Surface, Swap, Text, type Featured, type NoteContent } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { start } from '../hub/people';
  import { groups, week, type Kind } from '../notes/kinds';
  import { Playback } from '../player/playback.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { featured, heroOf, wideOf } from '../search/brain/library';
  import SearchBar from '../search/SearchBar.svelte';
  import Place from '../search/Place.svelte';
  import { from, film } from './media';
  import Materials from './review/Materials.svelte';
  import Review from './review/Review.svelte';
  import { review } from './review/state.svelte';

  const on = review.on, talk = review.talk;
  const search = new Search();
  provideBar(search);
  const home = $derived(search.at.world === 'watch' && search.at.page === 'For You' && !search.at.title);
  // On a phone the open search takes the whole width. The same width at which the tokens change.
  let screen = $state(innerWidth);
  const alone = $derived(screen <= 640 && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  // The hub sets the same settings as the search, and the panel can open it too.
  const hub = new Hub(search.shared, { get open() { return on.hub; }, set open(open) { on.hub = open; } });
  // Something to look at or listen to plays in the player, whether the search or the panel started it.
  const playback = new Playback({ get on() { return on.player; }, set on(playing) { on.player = playing; } });
  $effect(() => {
    const item = search.playing;
    if (!item || (item.medium !== 'watch' && item.medium !== 'listen')) return;
    const { id, name, medium, by, minutes, done } = item, length = (minutes ?? 90) * 60;
    untrack(() => playback.start({ id, title: name, line: by ?? undefined, art: wideOf(item), kind: medium === 'watch' ? 'film' : 'song', at: Math.round(length * (done ?? 0)), length }));
  });
  // On top, what is worth finding out about. What you are in the middle of is further down.
  const seen = new Map<string, number>();
  const place = (id: string, seconds: number) => void seen.set(id, seconds);
  const leads = $derived(home ? featured.map((item) => heroOf(item, { note: item.why, from: seen.get(item.id) })) : []);
  let lead = $state(0), liked = $state<string[]>([]);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id]);
  const keep = (id: string) => { search.later = flip(search.later, id); };
  /** Something lies over the page. */
  const covered = $derived(on.stage || on.dialog || on.menu || review.materials || search.open);
  let wide = $state(0), over = $state(false);
  $effect(() => () => { hub.stop(); talk.stop(); playback.end(); });
  type Title = ReturnType<typeof from>[number];
  const titles = $derived(from(start[hub.me]));
  // Caption for what cannot wait or is worth a moment, the pill for the rest. What you did yourself is said, but not kept.
  const say = (kind: Kind) => (groups.find(({ title }) => title === 'Something you did')!.kinds.includes(kind) ? talk.say(kind) : hub.history.say(kind.note.id));
  const notes = $derived([...talk.notes, ...hub.history.notes.map((note) => (note.id === 'award' ? { ...note, own: shore } : note))]);
  const leave = (note: NoteContent) => { talk.leave(note); hub.history.leave(note); };
  const loud = (note: NoteContent) => on.toast && (on.stage || (note.id === 'party' && hub.history.answered !== note.id) || !!note.own);
  let stands = $state(0), said = $state<NoteContent>();
</script>

<svelte:window bind:innerWidth={screen} onkeydown={(event) => { search.shortcut(event); if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet more()}
  <Cell icon="play" label="Play" onclick={() => (search.playing = featured[lead])} />
  <Cell icon="plus" label="Add to a list" onclick={() => {}} />
  <Cell icon="share" label="Share" onclick={() => {}} />
{/snippet}
{#snippet actions(it: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => search.go({ world: 'watch', page: 'For You', title: it.id })} />
  <Button bare material="none" icon="bookmark" label="Keep for later" pressed={search.later.includes(it.id)} whenOn={{ label: 'Kept for later' }} onclick={() => keep(it.id)} />
  <Button bare material="none" icon="heart" label="Like" pressed={liked.includes(it.id)} whenOn={{ label: 'Liked' }} onclick={() => (liked = flip(liked, it.id))} />
  <Button bare material="none" icon="more" label="More" menu={more} />
{/snippet}

<!-- Somewhere else, or someone else: everything on it changes, so it comes into focus where it is. -->
{#snippet content()}<Swap id={home ? hub.me : [search.at.world, search.at.page, search.at.title].join(' ')} what={{ home, titles, leads, at: search.at }}>{#snippet children(now, here)}{#if now.home}{@render page(now.titles, now.leads, here)}{:else}<Place at={now.at} later={search.later} covered={covered || !here} from={(id) => seen.get(id)} onlater={keep} onplace={place} />{/if}{/snippet}</Swap>{/snippet}

{#snippet page(titles: Title[], leads: Featured[], here: boolean)}
  {#snippet hero()}<Hero titles={leads} bind:shown={lead} covered={covered || !here} onplace={place} {actions} />{/snippet}
  <Page {hero}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
    <Section title="On repeat">{#each titles.slice(6) as title (title.id)}<Media shape="square" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="With friends">{#each titles.slice(9) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Edge at="top" whole shade shown={search.open} />
  <Bar shown={on.bar && !hub.over && !over} leave={alone ? 0 : hub.open ? hub.rest : wide}>{#snippet start()}<SearchBar />{/snippet}</Bar>
{/snippet}

{#snippet shore()}<Stack across gap="tight">{#each week as day (day.id)}<Media size="control" shape="circle" art={day.wide} name="" />{/each}</Stack>{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said && on.blur} {stands} art={said?.art} />
  <Edge at="right" shade shown={on.hub && on.blur} />
{/snippet}

{#snippet side()}
  <HubSide {hub} first={playback.row} />
  <Dialog bind:open={on.dialog} alert title="Remove from Carry on?" message="Night Ferry goes from this row. Your place in it is kept.">
    {#snippet actions()}<Button material="fill" label="Cancel" onclick={() => (on.dialog = false)} /><Button material="fill" tinted danger label="Remove" onclick={() => (on.dialog = false)} />{/snippet}
  </Dialog>
{/snippet}

{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && on.pill && !alone} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek}>
    <HubPill {hub} notes={notes.filter((note) => !loud(note))} onleave={leave} shown={on.pill && !alone} />
  </Player>
{/snippet}

{#snippet materials()}<Materials />{/snippet}

{#snippet menu()}<Dock at="center"><Surface material="glass" size="panel" nest><Surface><Text>Menu</Text></Surface></Surface></Dock>{/snippet}

{#snippet toast()}
  <Caption notes={notes.filter(loud)} aside={on.hub} onleave={leave} bind:saying={said} bind:stands />
  <!-- Only for trying things, so on a phone it leaves the hub alone. -->
  {#if screen > 640 || !hub.open}<Review {say} above={screen <= 640} />{/if}
{/snippet}

<Frame
  content={on.content ? content : undefined}
  stage={on.stage ? stage : undefined}
  {bar} {blur} hub={side} {pill}
  dialog={review.materials ? materials : undefined}
  menu={on.menu ? menu : undefined}
  {toast}
/>
{#if review.rate}<FrameRate />{/if}
