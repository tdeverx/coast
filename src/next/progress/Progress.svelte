<!--
  Everything you are in the middle of, in one row. Segments go between its parts. What of it shows is set beside the menu, with the rest of the page.
  Coast's server says what is in each part, and which parts have anything in them. The title leads to all of the part it is on.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Empty, Section, Segmented, Waiting } from 'coastal';
  import type { ProgressExperimentContent } from '#lib/progress-experiment.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import { canOf } from '../card/menu/can';
  import Title from '../card/Title.svelte';
  import { Row } from '../rows.svelte';
  import { shownOf } from '../titles';
  import { Parts, partsFor } from './parts.svelte';
  import { atEpisode, hrefOf, keyOf, lies, partOf, partsOf, pathOf, typeOf, viewOf, viewsOf, type Filter, type View } from './views';
  let { who, username, known, revision, filter, onclear, onnear, onfilled }: {
    /** Whose it is. The page behind it opens on the part this is on. */
    who: string;
    /** A profile has its own parts and never keeps another person's progress across visits. */
    username?: string;
    known?: Known;
    /** Changes when what you watched, kept or liked has. */
    revision: string;
    filter: Filter;
    /** Everything again. Left out where nothing was set. */
    onclear?: () => void;
    /** It is about to be on the screen, see `Section`. */
    onnear?: () => void;
    /** Hears whether there is anything in it at all, once that is known. */
    onfilled?: (filled: boolean) => void;
  } = $props();
  const personal = new Parts();
  const views = $derived(viewsOf(!!username, filter.type, !!username || canOf(page.data).keep));
  const parts = $derived(username ? personal : partsFor(who, filter.type));
  const filtered = $derived(!!onclear && (filter.here || filter.type !== 'all'));
  const shown = $derived(keyOf(parts.view, filter));

  const row = new Row<ProgressExperimentContent>();
  /** What each part held when it was last asked for. */
  let kept = $state.raw<Record<string, ShelfItem[]>>({});
  let counted = '';
  async function load(which: string, now: string) {
    const part = partOf(which), of = `${now} ${which.slice(part.length)}`, asks = filter;
    // Which parts are filled is asked along once, and again when that may have changed.
    if (username && counted !== of) kept = {};
    await row.load(pathOf(part, asks, { page: '1', preview: 'true', ...(counted !== of && { segments: 'true' }) }, username), true);
    const answer = row.answer;
    if (shown !== which || row.busy) return;
    if (!answer) {
      if (username && !row.failed) { parts.count([], now); onfilled?.(false); }
      return;
    }
    if (answer.availableViews) { counted = of; parts.count(answer.availableViews.map(viewOf), now); onfilled?.(answer.availableViews.length > 0); }
    // With nothing in the part that was asked for, the server answers with the first that has something.
    const got = viewOf(answer.view);
    kept = { ...kept, [keyOf(got, { type: typeOf(answer.kind), here: answer.scope === 'available' })]: answer.items };
    if (got !== part) parts.view = got;
  }
  $effect(() => { const which = shown, now = revision, of = `${now} ${which.slice(partOf(which).length)}`; untrack(() => { if (!kept[which] || counted !== of) void load(which, now); }); });
  $effect(() => row.stop);
  const items = $derived(kept[shown]);
  $effect(() => known?.show((items ?? []).map(({ id }) => id)));
</script>

{#snippet end()}<Segmented label="Progress" options={partsOf(views, parts.filled, parts.view)} bind:value={() => parts.view, (value) => (parts.view = value as View)} />{/snippet}
{#snippet waiting()}<Waiting shape={lies(parts.view, filter.type) ? 'wide' : 'poster'} caption />{/snippet}
{#snippet nothing()}
  {#if row.failed}<Empty caption sky="fog" title="This row didn’t load" line="Nothing of yours is lost."><Button material="clear" label="Try again" onclick={() => void load(shown, revision)} /></Empty>
  {:else}<Empty caption sky="clear" title="Nothing like that here" line={filtered ? 'There is more in this part than you are showing.' : undefined}>{#if filtered}<Button material="clear" label="Show everything" onclick={onclear} />{/if}</Empty>{/if}
{/snippet}

{#if !parts.filled || parts.filled.length}
  <Section title="Progress" href={username ? undefined : hrefOf(filter.type)} {onnear} {shown} {end} instead={!items ? (row.failed ? nothing : waiting) : items.length ? undefined : nothing}>
    {#snippet children(which)}
      {@const part = partOf(which)}
      {#each kept[which] ?? [] as item (item.entryId ?? item.id)}<Title title={shownOf(item, atEpisode(part))} wide={lies(part, filter.type)} caption {known} />{/each}
    {/snippet}
  </Section>
{/if}
