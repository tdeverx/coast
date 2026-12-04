<script lang="ts">
  import { invalidate } from '$app/navigation';
  import { loadingPulse } from '#lib/ui/visibility.js';
  import Button from '../components/Button.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import Heading from '../components/Heading.svelte';

  let { title, hero = false, failed = false, onretry = () => invalidate('coast:tracking') }: {
    title: string; hero?: boolean; failed?: boolean; onretry?: () => void | Promise<void>;
  } = $props();
  let retrying = $state(false);
  let retryFailed = $state(false);

  async function retry() {
    if (retrying) return;
    retrying = true;
    retryFailed = false;
    try { await onretry(); }
    catch { retryFailed = true; }
    finally { retrying = false; }
  }
</script>

{#if failed}
  <div class="content page" data-main-page-error>
    <EmptyState level={1} {title} icon="info" description={retryFailed ? 'Still unable to load. Try again in a moment.' : 'This page could not load.'}>
      <Button onclick={retry} disabled={retrying}>{retrying ? 'Retrying…' : 'Retry'}</Button>
    </EmptyState>
  </div>
{:else}
  <section aria-busy="true" aria-label={`Loading ${title}`} data-main-page-skeleton use:loadingPulse>
    <div class="content page" class:hero-space={hero}><Heading variant="page" {title} /></div>
    <div class="placeholders content" aria-hidden="true">
      {#each Array(8) as _, index (index)}<div class="skeleton placeholder"></div>{/each}
    </div>
  </section>
{/if}

<style>
  .page { padding-bottom: 0; }
  .hero-space {
    display: grid;
    align-items: end;
    min-block-size: var(--hero-height);
    padding-inline: var(--hero-gutter);
  }
  .placeholders {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: clamp(145px, 14vw, 210px);
    column-gap: var(--gutter);
    overflow: clip;
  }
  .placeholder {
    aspect-ratio: 2 / 3;
    border-radius: var(--media-card-corner-radius);
  }
</style>
