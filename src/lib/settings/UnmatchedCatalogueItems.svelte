<script lang="ts">
  import Button from '#lib/ui/components/Button.svelte';
  import type { loadSettingsData } from './data.server.js';

  let { data }: { data: NonNullable<Awaited<ReturnType<typeof loadSettingsData>>['unmatchedCatalogue']> } = $props();
  const provider = $derived(data.provider === 'trakt' ? 'Trakt' : 'Jellyfin');
  const labels: Record<string, string> = {
    'missing-id': 'Jellyfin has no TMDB, IMDb or TVDB ID',
    'invalid-tmdb-id': 'Jellyfin reported an invalid TMDB ID',
    'missing-tmdb-title': 'No title matched in TMDB',
    'missing-tmdb-season': 'TMDB does not list this season',
    'missing-tmdb-episode': 'TMDB does not list this episode at the reported number',
    'episode-order': 'Jellyfin and TMDB put this episode in different positions',
    'episode-identity': 'The Jellyfin episode could not be identified at this position in TMDB',
    'episode-title': 'The episode titles differ. Matching streams stay linked.',
    'conflicting-ids': 'The provider IDs point to different titles',
    'missing-show': 'The show has no verified TMDB match',
    'missing-number': 'Jellyfin did not report a season or episode number',
    'tmdb-unconfigured': 'Connect TMDB to verify this Jellyfin item',
    'unverified': 'This entry was imported before TMDB matching',
    'no-verified-match': 'Coast could not verify a catalogue match',
    'missing-tmdb-item': 'TMDB could not find the referenced item',
  };
  const path = (page: number) => `/settings/integrations?view=${data.provider === 'trakt' ? 'unmatched-trakt' : 'unmatched'}&page=${page}`;
  const number = (value: number) => String(value).padStart(2, '0');
</script>

<section aria-labelledby="unmatched-heading">
  <div class="toolbar">
    <h2 id="unmatched-heading">Unmatched {provider} items</h2>
    <Button href="/settings/integrations" emphasis="subtle">Integrations</Button>
  </div>
  <p>Correct the item in {provider} or its metadata source, then run the {provider} import again to retry the match.</p>
  {#if data.items.length}
    <ul>
      {#each data.items as { item, server } (`${item.instanceId}:${item.kind}:${item.externalId}`)}
        <li>
          <strong>{item.title}</strong>
          <span>{[server, item.showTitle, item.seasonNumber === null ? item.kind :
            `S${number(item.seasonNumber)}${item.episodeNumber === null ? '' : `E${number(item.episodeNumber)}`}`].filter(Boolean).join(' · ')}</span>
          <span>{labels[item.reason] ?? item.reason}</span>
          {#if 'tmdbTitle' in item && item.tmdbTitle}<span>TMDB title · {item.tmdbTitle}</span>{/if}
          <span class="ids">
            {provider} <code>{item.externalId}</code>
            {#each Object.entries(item.providerIds) as [provider, id] (provider)}
              · {provider.toUpperCase()} <code>{id}</code>
            {/each}
          </span>
        </li>
      {/each}
    </ul>
  {:else}
    <p>{data.page > 1 ? 'There are no items on this page.' : `No unmatched ${provider} items.`}</p>
  {/if}
  {#if data.page > 1 || data.more}
    <nav class="toolbar" aria-label="Unmatched items pages">
      {#if data.page > 1}<Button href={path(data.page - 1)} emphasis="subtle">Previous</Button>{/if}
      <span>Page {data.page}</span>
      {#if data.more}<Button href={path(data.page + 1)} emphasis="subtle">Next</Button>{/if}
    </nav>
  {/if}
</section>

<style>
  section, li { display: grid; gap: 0.375rem; }
  .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; }
  h2, p { margin: 0; }
  ul { list-style: none; margin: 0.5rem 0; padding: 0; }
  li { padding: 0.75rem 0; }
  li + li { border-top: 1px solid var(--line); }
  span, p { color: var(--text-muted, inherit); }
  .ids { overflow-wrap: anywhere; }
</style>
