<!-- The shimmer in every place it is for. Every piece is from the kit. -->
<script lang="ts">
  import { Dock, Frame, Hero, Icon, Media, Page, Section, Shimmer, Stack, Surface, Swap, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from, hero } from '../for-you/media';
  import { accent } from './colour';

  const picks = from(4).slice(0, 4);
  let following = $state(true), saving = $state(false), loading = $state(true), many = $state(false);
  const save = () => { saving = true; setTimeout(() => (saving = false), 6000); };
</script>

{#snippet lead()}
  <Hero titles={[{ id: 'Shimmer', name: 'Shimmer', art: hero.wide, facts: ['Point at a button, or press one'] }]}>{#snippet actions()}
      <Stack across>
        <Stack><Surface material="glass" shape="round" onclick={() => {}}><Shimmer><Stack across gap="nest"><Icon name="search" /><Text>Find</Text></Stack></Shimmer></Surface></Stack>
        <Stack><Surface material="glass" shape="round" pressed={following} onclick={() => (following = !following)}><Shimmer><Swap what={following ? 'Following' : 'Follow'}>{#snippet children(word)}<Text>{word}</Text>{/snippet}</Swap></Shimmer></Surface></Stack>
        <Stack><Surface material="glass" shape="round" label={saving ? 'Saving' : 'Save'} onclick={save}><Shimmer on={saving || undefined}><Swap what={saving ? 'Saving' : 'Save'}>{#snippet children(word)}<Text>{word}</Text>{/snippet}</Swap></Shimmer></Surface></Stack>
        <Surface material="glass" shape="circle" label="Close" onclick={() => {}}><Shimmer><Icon name="close" /></Shimmer></Surface>
      </Stack>
  {/snippet}</Hero>
{/snippet}

{#snippet content()}
  <Page hero={lead}>
    <Section title="Text and icons">
      <Shimmer on><Stack gap="nest"><Text role="title">Finding something for tonight</Text><Text>One light for all three lines</Text><Text role="small">So they move together</Text></Stack></Shimmer>
      <Shimmer on><Stack across gap="nest"><Icon name="layers" /><Icon name="search" /><Icon name="close" /></Stack></Shimmer>
    </Section>
    <Section title="In the colour of the picture">
      {#each picks as title (title.id)}
        <Stack gap="nest"><Media shape="wide" art={title.wide} name={title.name} />
          {#await accent(title.wide) then colour}<Shimmer on {colour}><Text role="title">For You</Text></Shimmer>{/await}
        </Stack>
      {/each}
    </Section>
    <Section title="Loading">
      <Shimmer on={loading}><Stack across>{#each { length: 5 }, at (at)}<Stack gap="nest"><Media name="" shape="poster" /><Text quiet>Loading</Text></Stack>{/each}</Stack></Shimmer>
    </Section>
    {#if many}
      <Section title="A hundred lights">{#each { length: 100 }, at (at)}<Shimmer on><Stack across gap="tight"><Icon name="layers" /><Text>{at + 1}</Text></Stack></Shimmer>{/each}</Section>
    {/if}
  </Page>
{/snippet}

{#snippet bar()}
  <Dock at="top">
    {#snippet end()}
      <Stack across gap="nest">
        <Surface material="glass" shape="round" pressed={loading} onclick={() => (loading = !loading)}><Shimmer><Text>Loading</Text></Shimmer></Surface>
        <Surface material="glass" shape="round" pressed={many} onclick={() => (many = !many)}><Shimmer><Text>Many</Text></Shimmer></Surface>
      </Stack>
    {/snippet}
  </Dock>
{/snippet}

<Frame {content} {bar} />
<FrameRate />
