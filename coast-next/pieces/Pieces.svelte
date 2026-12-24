<!-- The approved pieces, in every state, with the hub beside them. -->
<script lang="ts">
  import { Button, Cell, Cells, Hero, Page, Section, Segmented, Stack, Text } from '../../coastal';
  import { from } from '../for-you/media';
  import Hub from '../hub/Hub.svelte';

  const art = from(3)[0];
  const roomy = matchMedia('(min-width: 1100px)').matches;
  let place = $state('watch'), sort = $state('new'), quality = $state('auto');
  let watched = $state(true), liked = $state(false), saving = $state(false), asked = $state(true);
  const save = () => { saving = true; setTimeout(() => (saving = false), 4000); };
  const none = () => {};
</script>

{#snippet lead()}
  <Hero art={art.wide}>
    <Stack>
      <Text as="h1" role="hero">{art.name}</Text>
      <Stack across gap="nest">
        <Button icon="play" label="Play" onclick={none} />
        <Button icon="check" label="Watched" pressed={watched} onclick={() => (watched = !watched)} />
        <Button bare icon="heart" label="Like" pressed={liked} onclick={() => (liked = !liked)} />
        <Button bare icon="more" label="More" onclick={none} />
      </Stack>
    </Stack>
  </Hero>
{/snippet}

{#snippet page()}
  <Page hero={lead}>
    <Section title="Segments" list>
      <Segmented label="Place" bind:value={place} options={[{ value: 'watch', label: 'Watch', icon: 'film' }, { value: 'listen', label: 'Listen', icon: 'headphones' }, { value: 'read', label: 'Read', icon: 'book' }]} />
      <Segmented label="Sort by" bind:value={sort} options={[{ value: 'new', label: 'New' }, { value: 'name', label: 'Name' }, { value: 'rating', label: 'Rating' }, { value: 'year', label: 'Year' }, { value: 'mine', label: 'Mine', disabled: true }]} />
    </Section>
    <Section title="Cells" list>
      <Cells>
        <Cell icon="moon" label="Sleep timer" value="Off" opens onclick={none} />
        <Cell icon="subtitles" label="Subtitles" value="English" opens onclick={none} />
        <Cell icon="download" label="Download" value={saving ? 'Saving' : undefined} busy={saving} onclick={save} />
        <Cell icon="broadcast" label="Play on TV" disabled onclick={none} />
      </Cells>
      <Cells>
        {#each [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']] as [value, label] (value)}<Cell {label} pressed={quality === value} onclick={() => (quality = value)} />{/each}
        {#if asked}
          <Cell icon="friends" label="Rowan" line="Wants to join">
            <Button bare material="fill" icon="check" label="Let them in" onclick={() => (asked = false)} />
            <Button bare material="fill" icon="close" label="Not now" onclick={() => (asked = false)} />
          </Cell>
        {/if}
      </Cells>
    </Section>
    <Section title="Buttons">
      <Button label="Save" icon="save" busy={saving} onclick={save} />
      <Button label="Not yet" disabled onclick={none} />
      <Button label="Clear" icon="sparkle" material="clear" onclick={none} />
      <Button label="Fill" icon="layers" material="fill" onclick={none} />
    </Section>
  </Page>
{/snippet}

<Hub {page} open={roomy} switching={roomy} />
