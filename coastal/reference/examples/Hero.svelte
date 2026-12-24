<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, more: [{ title: 'row', all: { 'A row of its own': { place: 'across', more: true } } }] };
</script>
<script lang="ts">
  import { Button, Cell, Frame, Hero, Card, Page, Section, type Featured } from '../../index';
  import { featured, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { more, ...rest } = $derived(options);
  const between = $derived(options.place === 'across' || options.place === 'card');
</script>

{#snippet menu()}<Cell icon="info" label="Learn more" onclick={() => {}} /><Cell icon="bookmark" label="Keep for later" onclick={() => {}} />{/snippet}
{#snippet actions()}<Button icon="info" label="Learn more" /><Button bare material="none" icon="bookmark" label="Keep for later" />{/snippet}
{#snippet hero()}<Hero titles={featured} {actions} {...options} bind:shown={() => options.shown ?? 0, (at) => change('shown', at)} />{/snippet}
{#snippet one(title: Featured)}<Hero titles={[title]} {menu} onopen={() => {}} {actions} {...rest} row={more ? inside : undefined} />{/snippet}
{#snippet row(title: string)}<Section {title}>{#each titles as { id, name, wide } (id)}<Card shape="wide" art={wide} {name} />{/each}</Section>{/snippet}
{#snippet inside()}{@render row('More like this')}{/snippet}
{#snippet content()}<Page hero={between ? undefined : hero}>
  {#if between}{@render row('Over it')}{/if}
  {#if options.place === 'across'}{@render one(featured[0]!)}{:else if options.place === 'card'}<Section title="Worth a look">{#each featured as title (title.id)}{@render one(title)}{/each}</Section>{/if}
  {@render row('Under it')}
</Page>{/snippet}
<Frame {content} />
