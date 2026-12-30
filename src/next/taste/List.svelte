<!-- Everything someone said about their taste, in the sidebar, with what Coast asks about it on top. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { Button, Cell, Cells, Empty, Field, Stack, Waiting } from 'coastal';
  import type { TasteChoice } from '#lib/social/taste-page.js';
  import { api } from '#lib/ui/client.js';
  import { nameOf, shownOf } from '../titles';
  import Line from './Line.svelte';
  import { answers, signOf, taste } from './taste.svelte';
  import { doubtSays, openOf } from './words';
  let { onopen }: { /** All of one group, on a page of its own. */ onopen: (group: string) => void } = $props();
  onMount(() => void taste.again());
  let query = $state(''), found = $state.raw<TasteChoice[]>();
  /** by hand: how long someone stops typing before it is looked up, in milliseconds */
  const PAUSE = 200;
  const wanted = $derived(query.trim());
  $effect(() => {
    const word = wanted;
    if (!word) { found = undefined; return; }
    const going = new AbortController(), wait = setTimeout(() => void api<{ found: TasteChoice[] }>(`profile/taste/find?${new URLSearchParams({ query: word })}`, undefined, 'GET', { signal: going.signal }).then((answer) => { found = answer.found; }, () => { if (!going.signal.aborted) found = []; }), PAUSE);
    return () => { clearTimeout(wait); going.abort(); };
  });
  const all = $derived(taste.all), every = $derived(all ? [...new Map([...all.groups.flatMap(({ all }) => all), ...all.said].map((one) => [one.trait, one])).values()] : []);
  const parts = $derived(answers.map((answer) => ({ ...answer, lines: every.filter(({ trait }) => taste.how(trait) === answer.value) })).filter(({ lines }) => lines.length));
  const open = $derived(all ? openOf(all, taste.how) : []), not = $derived((taste.refused?.items ?? []).filter(({ id }) => taste.isNot(id)));
</script>

<Stack>
  <Cells label="Add to your taste"><Cell icon="search" label="Find"><Field kind="search" bind:value={query} placeholder="Horror, an actor, a director" /></Cell></Cells>
  {#if wanted}
    {#if !found}<Waiting as="tiles" />
    {:else if found.length}<Cells label="Found">{#each found as one (one.trait)}<Line {one} />{/each}</Cells>
    {:else}<Empty icon="search" title="Nothing called that" line="Try a genre, a theme, a studio, an actor or a director." />{/if}
  {:else if !all}
    {#if taste.failed}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void taste.again()} /></Empty>{:else}<Waiting as="tiles" />{/if}
  {:else}
    {#each all.doubts as doubt (doubt.trait)}{@const { trait, how } = doubt}{@const name = every.find((one) => one.trait === trait)?.name ?? doubt.word}
      <Cells title="Still true?" message="Until you say so, it counts for less.">
        <Cell icon="info" {...doubtSays(doubt)} long />
        <Cell label="Your answer" only><Button size="small" label="Still true" onclick={() => taste.keep(trait)} /><Button size="small" label={how > 0 ? 'Change to dislike' : 'Change to like'} onclick={() => taste.tell({ trait, name }, how > 0 ? -1 : 1)} /></Cell>
      </Cells>
    {/each}
    {#each parts as { value, label, lines } (value)}<Cells title={label}>{#each lines as one (one.trait)}<Line {one} />{/each}</Cells>{/each}
    {#if open.length}<Cells title="Say something about">{#each open as one (one.trait)}<Line {one} />{/each}</Cells>{/if}
    <Cells title={all.groups.length ? 'Everything' : undefined} label="Everything" message="Only you see this. It is never on your profile.">
      {#each all.groups as { name, all: lines } (name)}<Cell icon={signOf(lines[0]!.trait)} label={name} value={String(lines.length)} opens onclick={() => onopen(name.toLowerCase())} />
      {:else}<Cell icon="info" label="Nothing to pick from yet" />{/each}
    </Cells>
    {#if not.length}<Cells title="Not interested">{#each not as item (item.id)}
      {#snippet menu()}<Cell icon="undo" label="Suggest it again" onclick={() => void taste.allow(item.id)} /><Cell icon="info" label="Its page" onclick={() => void goto(shownOf(item).href)} />{/snippet}
      <Cell art={shownOf(item).tall} label={nameOf(item)} line={shownOf(item).line} {menu} />
    {/each}</Cells>{/if}
  {/if}
</Stack>
