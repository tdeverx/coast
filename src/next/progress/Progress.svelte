<!--
  Everything you are in the middle of, in one row. Segments go between its parts. What of it shows is set beside the menu, with the rest of the page.
  Coast's server says what is in each part, and which parts have anything in them.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Empty, Section, Segmented, Waiting } from 'coastal';
  import type { ProgressExperimentContent } from '#lib/progress-experiment.js';
  import type { ShelfItem } from '#lib/ui/shelves/types.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { Row } from '../rows.svelte';
  import { shownOf } from '../titles';
  import { asked, atEpisode, lies, partsOf, viewOf, viewsOf, type Filter, type Type, type View } from './views';
  let { known, revision, filter, onclear, onfilled }: {
    known?: Known;
    /** Changes when what you watched, kept or liked has. */
    revision: string;
    filter: Filter;
    /** Everything again. */
    onclear: () => void;
    /** Hears whether there is anything in it at all, once that is known. */
    onfilled?: (filled: boolean) => void;
  } = $props();
  const TYPES: { id: Type; kind: string }[] = [{ id: 'all', kind: 'all' }, { id: 'film', kind: 'movie' }, { id: 'series', kind: 'show' }];
  const views = viewsOf(false);
  let view = $state<View>('continue');
  const filtered = $derived(filter.here || filter.type !== 'all');
  const keyOf = (part: View, { type, here }: Filter) => `${part} ${type} ${here ? 'here' : 'any'}`;
  const shown = $derived(keyOf(view, filter));
  const partOf = (which: string) => which.split(' ')[0] as View;

  const row = new Row<ProgressExperimentContent>();
  /** The parts with something in them. Not known until the first answer. */
  let filled = $state.raw<View[]>();
  /** What each part held when it was last asked for. */
  let kept = $state.raw<Record<string, ShelfItem[]>>({});
  let counted = '';
  async function load(which: string, now: string) {
    const [part, type, here] = which.split(' ') as [View, Type, string];
    // Which parts are filled is asked along once, and again when that may have changed.
    const of = `${now} ${type} ${here}`, count = counted !== of;
    const query = new URLSearchParams({ category: 'screen', view: asked(part), kind: TYPES.find(({ id }) => id === type)!.kind, scope: here === 'here' ? 'available' : 'all', page: '1', preview: 'true', ...(count && { segments: 'true' }) });
    await row.load(`progress/experiment?${query}`, true);
    const answer = row.answer;
    if (!answer || shown !== which) return;
    if (answer.availableViews) { counted = of; filled = answer.availableViews.map(viewOf); onfilled?.(filled.length > 0); }
    // With nothing in the part that was asked for, the server answers with the first that has something.
    const got = viewOf(answer.view);
    kept = { ...kept, [keyOf(got, { type: TYPES.find(({ kind }) => kind === answer.kind)?.id ?? 'all', here: answer.scope === 'available' })]: answer.items };
    if (got !== part) view = got;
  }
  $effect(() => { const which = shown, now = revision, of = `${now} ${filter.type} ${filter.here ? 'here' : 'any'}`; untrack(() => { if (!kept[which] || counted !== of) void load(which, now); }); });
  $effect(() => row.stop);
  const items = $derived(kept[shown]);
  $effect(() => known?.show((items ?? []).map(({ id }) => id)));
</script>

{#snippet end()}<Segmented label="Progress" options={partsOf(views, filled, view)} bind:value={() => view, (value) => (view = value as View)} />{/snippet}
{#snippet waiting()}<Waiting shape={lies(view) ? 'wide' : 'poster'} caption />{/snippet}
{#snippet nothing()}
  {#if row.failed}<Empty caption sky="overcast" title="This row didn’t load" line="Nothing of yours is lost."><Button material="clear" label="Try again" onclick={() => void load(shown, revision)} /></Empty>
  {:else}<Empty caption sky="clear" title="Nothing like that here" line={filtered ? 'There is more in this part than you are showing.' : undefined}>{#if filtered}<Button material="clear" label="Show everything" onclick={onclear} />{/if}</Empty>{/if}
{/snippet}

{#if !filled || filled.length}
  <Section title="Progress" {shown} {end} instead={!items ? (row.failed ? nothing : waiting) : items.length ? undefined : nothing}>
    {#snippet children(which)}
      {@const part = partOf(which)}
      {#each kept[which] ?? [] as item (item.entryId ?? item.id)}<Title title={shownOf(item, atEpisode(part))} wide={lies(part)} caption {known} />{/each}
    {/snippet}
  </Section>
{/if}
