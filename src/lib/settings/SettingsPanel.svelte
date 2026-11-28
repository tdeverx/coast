<script lang="ts">
  import { page } from '$app/state';
  import { tick, untrack, type ComponentProps } from 'svelte';
  import { reportFailure } from '#lib/ui/client-context.js';
  import { backMediaDetails, closeMediaDetails } from '#lib/ui/media-navigation.js';
  import { api, message } from '#lib/ui/client.js';
  import type { loadSettingsData } from './data.server.js';
  import { onSettingsRefresh } from './overlay-refresh.js';
  import { settingsTargetAllowed, type settingsTarget } from './navigation.js';

  let { target }: { target: ReturnType<typeof settingsTarget> } = $props();
  let SettingsPage = $state<typeof import('./redesign/SettingsEditor.svelte').default>();
  let view = $state.raw<{ href: string; viewer: string; data: ComponentProps<NonNullable<typeof SettingsPage>>['data'] }>();
  let error = $state('');
  let pending: AbortController | undefined;
  const href = $derived(target?.href);
  const viewer = $derived(page.data.user);
  const viewerId = $derived(viewer?.id);
  const allowed = $derived(page.data.capabilities?.settingsSidebar === true && target && viewer && settingsTargetAllowed(target,viewer));
  const open = $derived(!!target && !!allowed && view?.viewer === viewerId);

  async function load(href: string, viewer: string, navigateOnError: boolean) {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    try {
      const [component, data] = await Promise.all([
        SettingsPage ?? import('./redesign/SettingsEditor.svelte').then(module => module.default),
        api<Awaited<ReturnType<typeof loadSettingsData>>>(`settings/sidebar?${new URLSearchParams({target:href})}`,undefined,'GET',{signal:controller.signal}),
      ]);
      if (controller.signal.aborted) return;
      SettingsPage = component;
      const { user, capabilities, experimentalMusic, experimentalGaming, experimentalBooks, experimentalComics } = page.data;
      view = { href, viewer, data: { ...data, user, capabilities, experimentalMusic, experimentalGaming, experimentalBooks, experimentalComics } };
      await tick();
    } catch (cause) {
      if (controller.signal.aborted) return;
      error = message(cause);
      if (navigateOnError) {
        if (view && page.state.mediaDetailDepth && page.state.mediaDetailDepth > 1) void backMediaDetails();
        else void closeMediaDetails();
      }
    } finally {
      if (pending === controller) pending = undefined;
    }
  }

  $effect(() => {
    const currentHref = href, id = viewerId;
    error = '';
    if (!currentHref || !id) return;
    if (!allowed) {
      view = undefined;
      void closeMediaDetails();
      return;
    }
    untrack(() => { void load(currentHref, id, true); });
    return () => { pending?.abort(); };
  });

  $effect(() => onSettingsRefresh(async () => {
    const currentHref = href, id = viewerId;
    if (currentHref && id && allowed) await load(currentHref, id, false);
  }));

  function releaseClosedView() {
    if (!href) view = undefined;
  }

  reportFailure(() => error);
</script>

{#if SettingsPage}
  {#each view ? [view] : [] as loaded (loaded.viewer)}
    <SettingsPage data={loaded.data} target={loaded.href} {open} onclose={closeMediaDetails} onclosed={releaseClosedView} />
  {/each}
{/if}
