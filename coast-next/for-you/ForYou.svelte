<!-- For You, bones only. Every piece is from the kit. This file only says what goes in which layer. -->
<script lang="ts">
  import { Bar, Dock, Edge, Frame, Hero, Icon, Media, Page, Section, Side, Stack, Stage, Surface, Swap, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from, hero, film } from './media';
  import Materials from './review/Materials.svelte';
  import Review from './review/Review.svelte';
  import { review } from './review/state.svelte';

  const on = review.on;
  // The pill stands in its own layer. The search leaves it the room it takes.
  let room = $state(0);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') on.hub = false; }} />

{#snippet lead()}
  <Hero art={hero.wide}>
    <Stack gap="nest"><Text as="h1" role="hero">{hero.name}</Text><Text quiet>Drama, 2 seasons</Text></Stack>
  </Hero>
{/snippet}

{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each from(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each from(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
    <Section title="On repeat">{#each from(6) as title (title.id)}<Media shape="square" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="With friends">{#each from(9) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Bar shown={on.bar} leave={room}>
    {#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}
  </Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={on.hub && on.blur} />{/snippet}

{#snippet hub()}
  <Side label="Your hub" open={on.hub}>
    <!-- Blank on purpose. The hub is designed from the top down, bit by bit. -->
    <Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Bar shown={on.pill} bind:width={room}>
    {#snippet end()}
      <Surface material="glass" shape="round" nest label="Your hub" pressed={on.hub} onclick={() => (on.hub = !on.hub)}><Surface shape="circle" /><Swap what={on.hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Surface>
    {/snippet}
  </Bar>
{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Text>Player</Text></Surface></Dock>{/snippet}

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
  player={on.player ? player : undefined}
  dialog={review.materials ? materials : on.dialog ? dialog : undefined}
  menu={on.menu ? menu : undefined}
  {toast}
/>
{#if review.rate}<FrameRate />{/if}
