<!-- The hero with whatever it can be given, one case after another. -->
<script lang="ts">
  import { Dock, Button, Cell, Frame, Hero, Card, Page, Section, Segmented, type Featured } from '../../coastal';
  import { titles } from '../search/brain/library';
  import { cases } from './cases';
  let picked = $state(cases[0].name), shown = $state(0), kept = $state<string[]>([]), liked = $state<string[]>([]);
  const now = $derived(cases.find(({ name }) => name === picked)!);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id]);
  const seen = titles.filter((item) => item.here && item.wide).slice(8, 20);
</script>

{#snippet more()}
  <Cell icon="play" label="Play" onclick={() => {}} />
  <Cell icon="plus" label="Add to a list" onclick={() => {}} />
  <Cell icon="share" label="Share" onclick={() => {}} />
{/snippet}
{#snippet actions(it: Featured)}
  <Button material="clear" icon="info" label="Learn more" onclick={() => {}} />
  <Button bare material="none" icon="bookmark" label="Keep for later" pressed={kept.includes(it.id)} whenOn={{ label: 'Kept for later' }} onclick={() => (kept = flip(kept, it.id))} />
  <Button bare material="none" icon="heart" label="Like" pressed={liked.includes(it.id)} whenOn={{ label: 'Liked' }} onclick={() => (liked = flip(liked, it.id))} />
  <Button bare material="none" icon="more" label="More" menu={more} />
{/snippet}

{#snippet hero()}<Hero titles={now.titles} bind:shown {actions} />{/snippet}
{#snippet content()}
  <Page {hero}>
    <Section title="Progress">{#each seen as item (item.id)}<Card shape="wide" art={item.wide ?? undefined} name={item.name} />{/each}</Section>
    <Section title="New to you">{#each seen as item (item.id)}<Card art={item.tall ?? undefined} name={item.name} />{/each}</Section>
  </Page>
{/snippet}
{#snippet choose()}<Segmented label="What it shows" options={cases.map(({ name }) => ({ value: name, label: name }))} bind:value={() => picked, (name) => { shown = 0; picked = name; }} />{/snippet}
{#snippet bar()}<Dock at="top" start={choose} />{/snippet}

<Frame {content} {bar} />
