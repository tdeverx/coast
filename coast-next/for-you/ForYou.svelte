<!-- For You, bones only. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import { Bar, Button, Caption, Cell, Cells, Dock, Edge, Frame, Hero, Icon, Media, Page, Pill, Section, Side, Stack, Stage, Surface, Swap, Switcher, Text, clock, type NoteContent } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { people, start, statuses, unlock } from '../hub/people';
  import { week } from '../notes/kinds';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { iconOf } from '../search/brain/library';
  import SearchBar from '../search/pieces/Pill.svelte';
  import Veil from '../search/pieces/Veil.svelte';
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
  $effect(() => { if (search.open) on.hub = false; });
  // Caption for what cannot wait or is worth a moment, the pill for the rest.
  const loud = (note: NoteContent) => on.toast && (on.stage || note.id === 'party' || !!note.own);
  const aloud = $derived(talk.notes.filter(loud)), quiet = $derived(talk.notes.filter((note) => !loud(note)));
  // Who you are. The page is about whoever that is.
  let me = $state('morgan'), who = $state(false), status = $state('online');
  const titles = $derived(from(start[me])), hero = $derived(titles[0]);
  $effect(() => { if (!on.hub) who = false; });
  const none = () => {};
  // The room the pill takes at rest, and with its buttons, for what stands left of it in other layers.
  let rest = $state(0), room = $state(0), over = $state(false), stands = $state(0), said = $state<NoteContent>();
  const inside = (event: Event) => event.target instanceof Element && !!event.target.closest('[data-bar]');
  function outside(event: PointerEvent) { if (search.open && !inside(event)) search.hide(); }
  // A press in the search leaves the caret where it is, so you can go on typing.
  function steady(event: MouseEvent) { if (search.open && document.activeElement === search.input && inside(event) && event.target !== search.input) event.preventDefault(); }
</script>

<svelte:window bind:innerWidth={screen} onkeydown={(event) => { search.shortcut(event); if (event.key === 'Escape') on.hub = false; }} onpointerdown={outside} onmousedown={steady} />

{#snippet lead()}
  <Hero art={hero.wide}>
    <Stack gap="nest"><Text as="h1" role="hero">{hero.name}</Text><Text quiet>Drama, 2 seasons</Text></Stack>
  </Hero>
{/snippet}

{#snippet content()}{#if home}{@render page()}{:else}<Place at={search.at} later={search.later} />{/if}{/snippet}

{#snippet page()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
    <Section title="On repeat">{#each titles.slice(6) as title (title.id)}<Media shape="square" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="With friends">{#each titles.slice(9) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Veil shown={search.open} />
  <Bar shown={on.bar && !over} leave={alone ? 0 : rest}>{#snippet start()}<SearchBar />{/snippet}</Bar>
{/snippet}

{#snippet shore()}<Stack across gap="tight">{#each week as day (day.id)}<Media size="control" shape="circle" art={day.wide} name="" />{/each}</Stack>{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said && on.blur} above={on.player || !!search.playing} {stands} art={said?.art} />
  <Edge at="right" shade shown={on.hub && on.blur} />
{/snippet}

{#snippet hub()}
  <Side label="Your hub" open={on.hub} covered={who}>
    {#snippet header()}
      <Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status statuses={me === 'backstage' ? undefined : statuses} leave={room}>
        <Cells>
          <Cell icon="friends" label="Manage profiles" opens onclick={none} />
          <Cell icon="logout" label="Log out" onclick={none} />
        </Cells>
      </Switcher>
    {/snippet}
    <!-- Blank on purpose. The hub is designed from the top down, bit by bit. -->
    <Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Pill notes={quiet} onleave={talk.leave} label="Your hub" pressed={on.hub} onclick={() => (on.hub = !on.hub)} shown={on.pill && !alone} bind:width={rest} bind:reach={room} bind:over>
    {#snippet beside()}
      <Button bare icon="bell" label="Activity" connected={!on.hub} onclick={none} />
      <Button bare icon="settings" label="Settings" connected={!on.hub} onclick={none} />
    {/snippet}
    <Swap id={talk.waiting?.id ?? 'you'} what={talk.waiting ?? 'you'} fit>{#snippet children(what)}{#if typeof what === 'string'}<Surface shape="circle" />{:else}<Stack across gap="nest"><Media size="control" shape="circle" art={what.faces?.[0].art} name="" /><Text counts>{clock(what.left ?? 0)}</Text></Stack>{/if}{/snippet}</Swap>
    <Swap fit what={on.hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Pill>
{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Swap id={search.playing?.id ?? 'none'} what={{ name: 'Player', ...search.playing }}>{#snippet children({ name, medium })}<Stack across gap="nest">{#if medium}<Icon name={iconOf[medium]} />{/if}<Text>{name}</Text></Stack>{/snippet}</Swap></Surface></Dock>{/snippet}

{#snippet dialog()}
  <Dock at="center" shade><Surface material="glass" size="panel" nest><Surface><Text>Dialog</Text></Surface><Surface /><Surface /><Surface /><Surface /></Surface></Dock>
{/snippet}

{#snippet materials()}<Materials />{/snippet}

{#snippet menu()}<Dock at="center"><Surface material="glass" size="panel" nest><Surface><Text>Menu</Text></Surface></Surface></Dock>{/snippet}

{#snippet toast()}
  <Caption notes={aloud} above={on.player || !!search.playing} aside={on.hub} onleave={talk.leave} bind:saying={said} bind:stands />
  <Review own={shore} />
{/snippet}

<Frame
  content={on.content ? content : undefined}
  stage={on.stage ? stage : undefined}
  {bar} {blur} {hub} {pill}
  player={on.player || search.playing ? player : undefined}
  dialog={review.materials ? materials : on.dialog ? dialog : undefined}
  menu={on.menu ? menu : undefined}
  {toast}
/>
{#if review.rate}<FrameRate />{/if}
