<script lang="ts">
  import { page } from '$app/state';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import { actionCategories, actionIcons } from '#lib/actions.js';
  import type { LibrarySurface } from '#lib/library.js';
  import SettingsSidebar from '#lib/settings/SettingsSidebar.svelte';
  import '#lib/settings/settings-surface.css';
  import Button from '../components/Button.svelte';
  import Icon, { type IconName } from '../components/Icon.svelte';

  type Link = { label: string; href: string; icon: IconName };
  let { id, open, onclose, medium, options, items, signedIn, requests, planning, switching, onmedium }: {
    id: string; open: boolean; onclose: () => void; medium: LibrarySurface;
    options: { value: LibrarySurface; label: string }[]; items: Link[];
    signedIn: boolean; requests: boolean; planning: boolean; switching: boolean;
    onmedium: (value: LibrarySurface) => void;
  } = $props();

  const continueLabels = { watch: 'Continue watching', play: 'Continue playing', read: 'Continue reading' };
  const shortcuts = $derived.by((): Link[] => {
    if (!signedIn || !options.some(option => option.value === medium)) return [];
    const category = actionCategories[medium];
    const progress = medium === 'listen' ? '/progress?scoped=true&category=music'
      : `/progress-experiment?category=${category}`;
    return [
      ...(medium === 'listen' ? [] : [{ label: continueLabels[medium], href: progress + '&view=continue', icon: 'play' as const }]),
      { label: 'Later', href: progress + '&view=watchlist', icon: 'bookmark' },
      { label: 'Recently added', href: `/for-you?view=${medium}&section=recent`, icon: 'history' },
      ...(medium === 'watch' && requests ? [{ label: 'Requests', href: '/for-you?view=watch&section=requests', icon: 'request' as const }] : []),
      ...(medium !== 'listen' && planning ? [{ label: 'Upcoming', href: `/for-you?view=${medium}&section=upcoming`, icon: 'calendar' as const }] : []),
    ];
  });

  const currentAddress = $derived(page.shallow?.url ?? page.url);

  function current(link: Link, exact: boolean) {
    const url = new URL(link.href, currentAddress.href);
    return currentAddress.pathname === url.pathname &&
      currentAddress.searchParams.get('section') === url.searchParams.get('section') &&
      (!exact || [...url.searchParams].every(([key, value]) => currentAddress.searchParams.get(key) === value));
  }

  function follow(event: MouseEvent) {
    if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
      onclose();
  }
</script>

{#snippet links(label: string, entries: Link[], shortcuts = false)}
  <nav class="drawer-group" aria-label={label} data-sveltekit-preload-data={shortcuts ? undefined : 'hover'}>
    <h2 class="settings-group-title">{label}</h2>
    <AuthSurface>
      {#each entries as item (item.href)}
        <a class="menu-row" href={item.href} aria-current={current(item, shortcuts) ? 'page' : undefined} onclick={follow}>
          <Icon name={item.icon} />
          <span class="menu-action-label">{item.label}</span>
          <span class="menu-chevron"><Icon name="right" /></span>
        </a>
      {/each}
    </AuthSurface>
  </nav>
{/snippet}

<SettingsSidebar {id} {open} {onclose} side="left" label="Browse">
  <div class="settings-frame browse-drawer">
    <header class="settings-chrome">
      <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Close browse" onclick={onclose} /></AuthSurface>
      <h1 class="settings-page-title" tabindex="-1">Browse</h1>
    </header>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
    <div class="settings-scroll" role="region" aria-label="Browse links" tabindex="0">
      <div class="settings-sections drawer-content">
        {#if signedIn && options.length}
          <section class="drawer-group" aria-label="Medium" aria-busy={switching}>
            <h2 class="settings-group-title">Medium</h2>
            <AuthSurface>
              {#each options as option (option.value)}
                <button type="button" class="menu-row" aria-pressed={option.value === medium} disabled={switching}
                  onclick={() => onmedium(option.value)}>
                  <Icon name={actionIcons[option.value]} />
                  <span class="menu-action-label">{option.label}</span>
                  {#if option.value === medium}<Icon name="check" />{/if}
                </button>
              {/each}
            </AuthSurface>
          </section>
        {/if}
        {@render links('Pages', items)}
        {#if shortcuts.length}{@render links('Shortcuts', shortcuts, true)}{/if}
      </div>
    </div>
  </div>
</SettingsSidebar>

<style>
  .browse-drawer {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    inline-size: min(100%, var(--auth-width));
    min-block-size: 0;
  }
  .drawer-content { padding-block: var(--auth-gap); }
  .drawer-group { display: grid; gap: var(--auth-action-gap); }
  .menu-row:is([aria-pressed='true'], [aria-current='page']) {
    background: var(--control-hover-fill);
    color: var(--ink);
  }
</style>
