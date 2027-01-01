<!--
  The one page of rows. For You, Discover, a studio, someone, a movie, a record or a game: all of them are this page, with something else at the top and other rows in it.
  Nothing in here knows which of them it is.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Hero, Lazy, Page, Rating, type Featured } from '../../coastal';
  import TitleMenu from '../card/TitleMenu.svelte';
  import { mine } from '../card/yours.svelte';
  import { useCore } from './core.svelte';
  import { usePlays } from './plays.svelte';
  import Row from './Row.svelte';
  import { nextRow, type Spec } from './rows';
  import type { Sheet } from './sheet';
  let { sheet, look, second }: { sheet: Sheet; /** Stands after its first row, for a concept that adds one. */ second?: Snippet; /** Which part of it the media bar is at, when that is not where someone is. */ look?: number } = $props();
  const core = useCore(), plays = usePlays();
  let page = $state<ReturnType<typeof Page>>(), along = $state<ReturnType<typeof Row>>();
  export const top = () => page?.top();
  let more = $state.raw<Spec[]>([]);
  const kind = $derived(sheet.more?.kind), focus = $derived(sheet.more?.focus);
  const add = () => { if (kind === undefined) return; const next = nextRow(kind, more, focus, untrack(() => sheet.rows)); if (next) more = [...more, next]; };
  $effect.pre(() => { void kind; void focus; untrack(() => { more = []; for (let i = 0; i < 4; i++) add(); }); }); // by hand: as many as fill the first screen
  $effect(() => { const to = look; if (to !== undefined) untrack(() => along?.show(to)); });
</script>

{#snippet actions({ id }: Featured)}{@const { main = [], more = [] } = sheet.acts?.(id) ?? {}}
  {#if sheet.about}{@const { title, kind, here } = sheet.about(id)}{@const now = { ...title.facts, ...mine.of(title.id) }}
    <TitleMenu {title} {kind} {now} {here} onplay={() => main[0]?.onclick()} onsave={() => mine.set(title.id, { saved: !now.saved })}>
      {#snippet children(menu, _, request)}
        {#if here}{#each main as { icon, label, onclick } (icon)}<Button material="clear" {icon} {label} {onclick} />{/each}
        {:else}<Button material="clear" icon="download" label={now.request ? 'Requested' : 'Request'} disabled={!!now.request} onclick={request ?? (() => mine.set(title.id, { request: 'asked' }))} />{/if}
        {#if here && sheet.stars}<Rating label="Your stars" value={now.rating ?? 0} onchange={(rating) => mine.set(title.id, { rating: rating || undefined })} />{/if}
        {#each more as { icon, label, onclick } (icon)}<Button bare material="none" {icon} {label} {onclick} />{/each}
        <Button bare material="none" icon="bookmark" label="Keep for later" pressed={!!now.saved} whenOn={{ label: 'Kept for later' }} onclick={() => mine.set(title.id, { saved: !now.saved })} />
        <Button bare material="none" icon="heart" label="Like" pressed={!!now.liked} whenOn={{ label: 'Liked' }} onclick={() => mine.set(title.id, { liked: !now.liked })} />
        {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
        {#if sheet.back}<Button bare material="none" {...sheet.back} />{/if}
      {/snippet}
    </TitleMenu>
  {:else}
    {#each main as { icon, label, onclick } (icon)}<Button material="clear" {icon} {label} {onclick} />{/each}
    {#each more as { icon, label, onclick } (icon)}<Button bare material="none" {icon} {label} {onclick} />{/each}
  {/if}
{/snippet}
{#snippet hero()}<Hero titles={sheet.top!} covered={plays.playback.whole} {actions} />{/snippet}

<Page hero={sheet.top?.length ? hero : undefined} bind:this={page}>
  {#each sheet.rows as one, i (one.key)}{#if i === 1}{@render second?.()}{/if}{#if one.along}<Row {one} bind:this={along} />{:else}<Row {one} />{/if}{/each}
  {#if kind !== undefined && core.endless}{#key kind}<Lazy label="Rows" gap="section" items={more} key={({ key }) => key} kind={({ as }) => as} onend={add}>{#snippet children(one)}<Row {one} />{/snippet}</Lazy>{/key}{/if}
</Page>
