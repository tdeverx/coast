<!--
  The buttons at the top of a page, the same everywhere: what someone came for on glass, then what goes with it, keeping it for later, saying how it fits, sending it to a friend and all the rest its card can.
  A movie, a book, a record or a game: each has its own menu behind it, and nobody sees a difference.
-->
<script lang="ts">
  import { innerWidth } from 'svelte/reactivity/window';
  import { page } from '$app/state';
  import { Button, Cell, Rating, screen } from 'coastal';
  import type { Catalogue } from '../card/menu/catalogue.svelte';
  import { canOf } from '../card/menu/can';
  import CatalogueMenu from '../card/menu/CatalogueMenu.svelte';
  import Opens from '../card/menu/Opens.svelte';
  import TitleMenu from '../card/menu/TitleMenu.svelte';
  import Taste from '../taste/TasteButton.svelte';
  import { told } from '../notes/told';
  import { asking, isAsked } from '../requests/asking';
  import type { Act, Acts } from './sheet';
  let { acts, match, card = false }: { acts: Acts; /** It stands on a card, which leaves it less room than the screen has. */ card?: boolean; /** How well it fits whoever looks. The menu has the whole reason. */ match?: number } = $props();
  const can = $derived(canOf(page.data)), { main = [], more = [], title, person, stars, part, back, links = [] } = $derived(acts), facts = $derived({ ...(acts.facts ?? title?.facts), match });
  /** by hand: on the smallest phones the word of the first button would run into the next. Beside the stars it is its icon alone. A card is narrower than its screen by what shows of the ones beside it. */
  const small = $derived((innerWidth.current ?? Infinity) - (card ? 56 : 0) < 340);
  /** It is not here, and there is no server to ask for it. */
  const tracks = $derived(!main.length && !!title?.away && !can.request);
  /** Beside the stars, or a moment to play from, a narrow screen has no room for these. They are behind the More button too. */
  const keeps = $derived(!(screen.narrow && (stars || acts.tight)) && !(small && tracks));
  /** One more that stands beside the first on a phone, or a first one with a long name, leaves no room for a friend, who is behind the More button too. Neither does the smallest phone. */
  const sends = $derived(keeps && !small && !(screen.narrow && (more.length || tracks)));
  const run = async (task: ReturnType<Catalogue['save']>) => { const done = await task; if (!done.ok && done.why) told.failed(title!.name, new Error(done.why)); return done.ok; };
</script>

{#snippet first(all: Act[])}{#each all as { bare, ...one } (one.icon)}<Button material="clear" {...one} bare={(bare && screen.narrow) || (small && !!stars)} />{/each}{/snippet}
{#snippet beside()}{#each more as { bare: _, ...one } (one.icon)}<Button bare material="none" {...one} />{/each}{/snippet}
<!-- In a list of its own, so it still knows what it was while it goes: pressing it takes it away. -->
{#snippet returns()}{#each back ? [back] : [] as { bare: _, ...one } (one.label)}<Button bare material="none" {...one} />{/each}{/snippet}
{#snippet away()}{#if person && can.suggest}<Taste what={person} line />{/if}{#each links as { label, href } (href)}<Cell icon="link" {label} {href} away />{/each}{/snippet}

{#if title?.item}
  {#key title.id}
    <TitleMenu {title} now={facts} {can} ahead={title.away && can.request}>
      {#snippet children(menu, behind, request, it, send, logs)}
        {#if main.length}{@render first(main)}
        {:else if facts.comes && it && can.keep}<Button material="clear" icon="bell" label="Tell me" pressed={it.active.watchlist} whenOn={{ icon: 'check', label: 'You will hear' }} disabled={it.working} onclick={() => it.keep('watchlist')} />
        {:else if behind.request && title.away}<Button material="clear" icon="download" label={facts.request === 'asked' ? 'Requested' : facts.request === 'coming' ? 'On its way' : 'Request'} onclick={isAsked(facts.request) ? () => asking.see(title.item!) : request ?? (() => asking.open(title.id))} />
        {:else if tracks && it && logs}
          <!-- Nobody to ask for it: what is left is saying they have seen it. -->
          {#if it.group}<Button material="clear" icon="check" label="Mark as watched" disabled={it.working} menu={logs} />
          {:else}<Button material="clear" icon="check" label="Mark as watched" pressed={it.active.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={it.working} onclick={() => (it.active.watched ? it.unwatched() : it.watched('now'))} />{/if}
        {/if}
        {#if it && stars && can.rate}<Rating label="Your stars" value={facts.rating ?? 0} disabled={it.working} onchange={(rating) => it.rate(rating || null)} />{/if}
        {@render beside()}
        {#if it && keeps}
          {#if part && can.all && !tracks}<Button bare material="none" icon="check" label="Mark as watched" pressed={it.active.watched} whenOn={{ icon: 'checkCircle', label: 'Watched' }} disabled={it.working || !!facts.comes} onclick={() => (it.active.watched ? it.unwatched() : it.watched('now'))} />
          {:else if can.keep}<Button bare material="none" icon="bookmark" label="Keep for later" pressed={it.active.watchlist} whenOn={{ label: 'Kept for later' }} disabled={it.working} onclick={() => it.keep('watchlist')} />{/if}
        {/if}
        {#if keeps && can.suggest}<Taste what={title} />{/if}
        {#if send && sends}<Button bare material="none" icon="send" label="Send to a friend" onclick={send} />{/if}
        {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
        {@render returns()}
      {/snippet}
    </TitleMenu>
  {/key}
{:else if title?.thing}
  {#key title.id}
    <CatalogueMenu thing={title.thing} {match}>
      {#snippet children(menu, _behind, _request, _screen, it, send)}
        <!-- The page shows what is so now, so it asks before anyone opens the menu. -->
        <Opens onopen={it.open} onclose={it.stop} />
        {@render first(main)}
        {#if it.can.keep && stars && !screen.narrow}<Rating label="Your stars" value={it.now.rating ?? 0} disabled={it.busy} onchange={(rating) => run(it.rate(rating))} />{/if}
        {@render beside()}
        {#if it.can.keep}
          <Button bare material="none" icon="bookmark" label="Keep for later" pressed={it.now.saved} whenOn={{ label: 'Kept for later' }} disabled={it.busy} onclick={() => run(it.save())} />
        {/if}
        {#if can.suggest && title.thing?.workId && title.kind !== 'volume'}<Taste what={{ id: title.thing.workId, name: title.name, kind: title.kind }} />{/if}
        {#if send && sends}<Button bare material="none" icon="send" label="Send to a friend" onclick={send} />{/if}
        {#if menu}<Button bare material="none" icon="more" label="More" {menu} />{/if}
        {@render returns()}
      {/snippet}
    </CatalogueMenu>
  {/key}
{:else}
  {@render first(main)}{@render beside()}
  {#if person && can.suggest}<Taste what={person} />{/if}
  {#if links.length}<Button bare material="none" icon="more" label="More" menu={away} />{/if}
  {@render returns()}
{/if}
