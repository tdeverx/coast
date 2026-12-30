<!-- What Coast opens with when it can't be reached. The service worker keeps it, see src/lib/offline/kept-page.ts. It goes on by itself. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Frame, Hero, Page, lasts, theme } from 'coastal';
  import { landing } from '#lib/interface.js';
  import { noteWords } from './notes/local';
  import Viewport from './Viewport.svelte';
  import { onDevice } from './settings/themes.svelte';

  Object.assign(theme, onDevice().theme);
  let busy = $state(false);
  async function look() {
    if (busy) return;
    busy = true;
    try {
      if ((await fetch('/api/v1/health', { cache: 'no-store' })).ok) return location.replace(landing(location.hash.slice(1)));
    } catch { /* Still away. */ }
    busy = false;
  }
  onMount(() => {
    const often = setInterval(() => { if (!document.hidden) void look(); }, lasts.glance * 1000);
    return () => clearInterval(often);
  });
</script>

<Viewport />
<svelte:head><title>Coast</title></svelte:head>
<svelte:window ononline={look} />
<svelte:document onvisibilitychange={() => { if (!document.hidden) void look(); }} />

{#snippet hero()}<Hero full titles={[{ id: 'offline', name: noteWords.offline.title, story: `${noteWords.offline.line}. Coast opens by itself once it’s back.`, sky: 'dark' }]}>
  {#snippet actions()}<Button material="clear" icon="retry" label="Try again" {busy} onclick={look} />{/snippet}
</Hero>{/snippet}
{#snippet content()}<Page {hero} />{/snippet}
<Frame {content} />
