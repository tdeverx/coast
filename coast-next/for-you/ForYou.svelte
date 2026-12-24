<!-- For You, bones only. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import { Bar, Dock, Edge, Frame, Hero, Icon, Media, Page, Section, Side, Stack, Stage, Surface, Swap, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import { iconOf } from '../search/brain/library';
  import SearchBar from '../search/pieces/Pill.svelte';
  import Veil from '../search/pieces/Veil.svelte';
  import Place from '../search/Place.svelte';
  import { from, hero, film } from './media';
  import Materials from './review/Materials.svelte';
  import Review from './review/Review.svelte';
  import { review } from './review/state.svelte';

  const on = review.on;
  const search = new Search();
  provideBar(search);
  const home = $derived(search.at.world === 'watch' && search.at.page === 'For You' && !search.at.title);
  // On a phone the open search takes the whole width. The same width at which the tokens change.
  let room = $state(innerWidth);
  const alone = $derived(room <= 640 && search.open);
  $effect(() => { if (search.open) on.hub = false; });
  const inside = (event: Event) => event.target instanceof Element && !!event.target.closest('[data-bar]');
  function outside(event: PointerEvent) { if (search.open && !inside(event)) search.hide(); }
  // A press in the search leaves the caret where it is, so you can go on typing.
  function steady(event: MouseEvent) { if (search.open && document.activeElement === search.input && inside(event) && event.target !== search.input) event.preventDefault(); }
</script>

<svelte:window bind:innerWidth={room} onkeydown={(event) => { search.shortcut(event); if (event.key === 'Escape') on.hub = false; }} onpointerdown={outside} onmousedown={steady} />

{#snippet lead()}
  <Hero art={hero.wide}>
    <Stack gap="nest"><Text as="h1" role="hero">{hero.name}</Text><Text quiet>Drama, 2 seasons</Text></Stack>
  </Hero>
{/snippet}

{#snippet content()}{#if home}{@render page()}{:else}<Place at={search.at} later={search.later} />{/if}{/snippet}

{#snippet page()}
  <Page hero={lead}>
    <Section title="Carry on">{#each from(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each from(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
    <Section title="On repeat">{#each from(6) as title (title.id)}<Media shape="square" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="With friends">{#each from(9) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Veil shown={search.open} />
  <Bar shown={on.bar}>{#snippet start()}<SearchBar />{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={on.hub && on.blur} />{/snippet}

{#snippet hub()}
  <Side label="Your hub" open={on.hub}>
    <!-- Blank on purpose. The hub is designed from the top down, bit by bit. -->
    <Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Bar shown={on.pill && !alone}>
    {#snippet end()}
      <Surface material="glass" shape="round" nest label="Your hub" pressed={on.hub} onclick={() => (on.hub = !on.hub)}><Surface shape="circle" /><Swap what={on.hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Surface>
    {/snippet}
  </Bar>
{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Swap id={search.playing?.id ?? 'none'} what={{ name: 'Player', ...search.playing }}>{#snippet children({ name, medium })}<Stack across gap="nest">{#if medium}<Icon name={iconOf[medium]} />{/if}<Text>{name}</Text></Stack>{/snippet}</Swap></Surface></Dock>{/snippet}

{#snippet dialog()}
  <Dock at="center" shade><Surface material="glass" size="panel" nest><Surface><Text>Dialog</Text></Surface><Surface /><Surface /><Surface /><Surface /></Surface></Dock>
{/snippet}

{#snippet materials()}<Materials />{/snippet}

{#snippet menu()}<Dock at="center"><Surface material="glass" size="panel" nest><Surface><Text>Menu</Text></Surface></Surface></Dock>{/snippet}

{#snippet toast()}
  {#if on.toast}<Dock at="bottom" above><Surface material="glass" shape="round"><Text>Toast</Text></Surface></Dock>{/if}
  <Review />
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
