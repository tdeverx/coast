<!-- You and a friend on one page: something for both of you on top, then one line. The most alike comes first, and the further down the less, from the same stars to worlds apart. At the foot stands what each of you likes more. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Empty, Hero, Page, Section, Stop, Stops } from 'coastal';
  import type { Alike } from '#lib/profile/alike.js';
  import { profilePath } from '#lib/profile/url.js';
  import { api, ApiError } from '#lib/ui/client.js';
  import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
  import { knowing } from '../card/knowing.svelte';
  import { whileEmpty } from '../empty.svelte';
  import Lost from '../Lost.svelte';
  import Place from './Place.svelte';
  import Themes from './Themes.svelte';
  import Tonight from './Tonight.svelte';
  import { short } from './words';
  let { username, onname }: { username: string; /** Hears what the page is called, for the name of the tab. */ onname?: (name: string) => void } = $props();
  const known = knowing(), revision = $derived(contentRevisionKey(page.data, ['tracking', 'social']));
  let all = $state.raw<Alike>(), stage = $state<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  let asking: AbortController | undefined;
  /** What is shown stays until the new answer is there, and when that does not come. */
  async function load() {
    asking?.abort();
    const { signal } = asking = new AbortController();
    if (!all) stage = 'loading';
    try { const now = await api<Alike>(`profile/alike?username=${encodeURIComponent(username)}`, undefined, 'GET', { signal }); if (!signal.aborted) { all = now; stage = 'ready'; } }
    catch (cause) { if (signal.aborted) return; const gone = cause instanceof ApiError && [401, 403, 404].includes(cause.status); if (gone || !all) { all = undefined; stage = gone ? 'gone' : 'failed'; } }
  }
  $effect(() => { void revision; untrack(() => void load()); return () => asking?.abort(); });
  whileEmpty(() => stage === 'loading');
  $effect(() => { if (all) onname?.(`You and ${all.friend.name}`); });
  const you = $derived({ name: 'You', art: page.data.user?.settings.profile?.avatar ?? undefined });
  const none = $derived(!!all && !all.apart.length && !all.themes.length);
</script>

{#snippet hero()}
  {#if !all}<Lost stage={stage === 'ready' ? 'loading' : stage} name="This isn’t shared" why="They keep their stars to themselves, or you are not friends." onretry={load} />
  {:else if all.tonight}<Tonight pick={all.tonight} friend={all.friend} />
  {:else if none}<Hero full titles={[{ id: 'alike-none', name: 'Nothing in common yet', story: `Once you and ${all.friend.name} both gave something stars, it shows here.`, sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="user" label={all!.friend.name} href={profilePath(username)} />{/snippet}</Hero>{/if}
{/snippet}
{#snippet nothing()}<Empty sky="clear" title="Nothing in common yet" line={`Once you and ${all!.friend.name} both gave something stars, it shows here.`} />{/snippet}
{#if !all || (none && !all.tonight)}<Page {hero} />
{:else}{@const { friend, apart, themes } = all}{@const them = { name: friend.name, art: friend.avatar ?? undefined }}
  <Page hero={all.tonight ? hero : undefined}>
    {#if none}<Section title={`You and ${friend.name}`} alone instead={nothing}>{#snippet children()}{/snippet}</Section>
    {:else}<Stops label={`You and ${friend.name}, from the most alike to the farthest apart, then your themes`} at="">
      {#each apart as place (place.apart)}<Stop id={String(place.apart)} says={place.apart ? `${short(place.apart)} apart` : 'Same'} passed={!place.apart} by="top"><Place {...place} {you} {them} {known} /></Stop>{/each}
      {#if themes.length}<Stop id="themes" says="Themes" by="top"><Themes {themes} {you} {them} {known} /></Stop>{/if}
    </Stops>{/if}
  </Page>
{/if}
