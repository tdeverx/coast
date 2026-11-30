<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import SettingsPanels from '#lib/ui/cards/editor/SettingsPanels.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon, { type IconName } from '#lib/ui/components/Icon.svelte';
  import type { SettingsPage } from './navigation.js';
  import { settingsPageSlide } from './page-motion.js';
  import { settingsTitles, type SettingsSection } from './sections.js';
  import './settings-surface.css';

  let { location, identity, appearanceNote, privacyNote, libraryOnly, showAnalytics, returnFromPersonalise = false,
    saveForm, busy, dirty, onclose, onback, children, footer, dialogs }: {
    location: SettingsPage;
    identity: { name: string; avatar?: string | null; detail: string };
    appearanceNote: string;
    privacyNote: string;
    libraryOnly: boolean;
    showAnalytics: boolean;
    returnFromPersonalise?: boolean;
    saveForm?: string;
    busy: boolean;
    dirty: boolean;
    onclose: () => void;
    onback: (event: MouseEvent) => void;
    children: Snippet;
    footer?: Snippet;
    dialogs?: Snippet;
  } = $props();

  const icons: Record<SettingsSection, IconName> = {
    insights: 'history', 'library-insights': 'discover', 'analytics-policy': 'shield',
    account: 'user', api: 'key', appearance: 'image', collection: 'collection', connections: 'link',
    features: 'sliders', pending: 'refresh', personalise: 'settings05', playback: 'play', privacy: 'shield', users: 'friends',
    activity: 'list', admin: 'home', backups: 'download', benchmarks: 'ruler', 'features-policy': 'shield',
    accounts: 'friends', integrations: 'server', jobs: 'clock', maintenance: 'settings', policies: 'shield',
    language: 'discover', notifications: 'bell', sync: 'refresh', 'playback-invitations': 'share', developer: 'sliders',
  };
  const titleId = $props.id();
  let heading: HTMLHeadingElement;
  let previous = untrack(() => location);
  let direction = $state<-1 | 1>(1);

  function focusReturnedHeading(node: HTMLHeadingElement) {
    if (returnFromPersonalise) node.focus({ preventScroll: true });
  }

  $effect.pre(() => {
    const next = location;
    if (next.key === previous.key) return;
    direction = next.depth < previous.depth ? -1 : 1;
    previous = next;
    void tick().then(() => {
      if (location.key === next.key) heading?.focus({ preventScroll: true });
    });
  });
</script>

{#snippet row(label: string, icon: IconName, href: string, note?: string)}
  <a class="menu-row overview-row" {href}>
    <Icon name={icon} size={16} />
    <span class="overview-label">{label}</span>
    {#if note}<span class="menu-row-note overview-note">{note}</span>{/if}
    <span class="menu-chevron"><Icon name="right" size={16} /></span>
  </a>
{/snippet}

{#snippet sectionRow(id: SettingsSection, note?: string, label = settingsTitles[id])}
  {@render row(label, icons[id], `/settings/${id}`, note)}
{/snippet}

{#snippet personal()}
  <AuthSurface>
    <a class="menu-row settings-identity-row" href="/settings/account" aria-label={`Account settings for ${identity.name}`}>
      <AccountIdentity {...identity} />
      <span class="menu-chevron"><Icon name="right" size={16} /></span>
    </a>
  </AuthSurface>
  <AuthSurface>
    {#if showAnalytics}{@render sectionRow('insights')}{/if}
    {@render sectionRow('appearance', appearanceNote)}
    {#if libraryOnly}
      {@render row('Reading', 'library', '/settings/playback')}
    {:else}
      {@render sectionRow('playback')}
    {/if}
    {@render sectionRow('language')}
    {#if !libraryOnly}{@render sectionRow('collection')}{/if}
    {@render sectionRow('notifications')}
    {@render sectionRow('privacy', libraryOnly ? undefined : privacyNote)}
    {#if !libraryOnly}
      {@render sectionRow('connections')}
    {/if}
    {@render sectionRow('features')}
  </AuthSurface>
{/snippet}

{#snippet administrator()}
  <AuthSurface>
    {@render sectionRow('admin')}
    {#if showAnalytics}{@render sectionRow('library-insights')}{/if}
    {@render sectionRow('accounts')}
    {@render sectionRow('policies')}
    {@render sectionRow('integrations')}
    {@render sectionRow('maintenance')}
  </AuthSurface>
{/snippet}

{#snippet accounts()}
  <AuthSurface>
    {@render sectionRow('users')}
    {@render row('Invitations', 'ticket', '/settings/users?view=invites')}
    {@render row('Access presets', 'sliders', '/settings/users?view=defaults')}
    {@render sectionRow('features-policy')}
  </AuthSurface>
{/snippet}

{#snippet maintenance()}
  <AuthSurface>
    {@render sectionRow('jobs')}
    {@render sectionRow('backups')}
    {@render sectionRow('activity')}
    {@render sectionRow('benchmarks')}
    {@render sectionRow('developer')}
  </AuthSurface>
{/snippet}

<div class="settings-frame settings-aligned">
  <header>
    <nav class="settings-chrome settings-page-controls settings-row-column" aria-label={location.admin ? 'Admin navigation' : 'Settings navigation'}>
      <div class="settings-leading-action" data-detail-back={location.parent ? '' : undefined}>
        <AuthSurface anchor>
          <Button href={location.parent} onclick={location.parent ? onback : onclose} size="segment" icon="arrowLeft"
            class="settings-chrome-button" label={location.parent ? 'Back' : location.admin ? 'Close Admin' : 'Close Settings'} />
        </AuthSurface>
      </div>
      <h1 class="settings-page-title" id={titleId} bind:this={heading} tabindex="-1" use:focusReturnedHeading>{location.title}</h1>
      {#if saveForm}
        <div class="settings-ending-action">
          <AuthSurface anchor>
            <Button size="segment" class="settings-chrome-button" icon="save" type="submit" form={saveForm}
              label={busy ? 'Saving…' : 'Save'} title={busy ? 'Saving…' : 'Save'} disabled={busy || !dirty} />
          </AuthSurface>
        </div>
      {/if}
    </nav>
  </header>

  <div class="settings-pages" in:settingsPageSlide|global={returnFromPersonalise ? -1 : undefined}>
    <SettingsPanels section={location.key} {direction} liveBackdrop pageNavigation>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keep the scroll region keyboard accessible.) -->
      <div class="settings-scroll" role="region" aria-labelledby={titleId} tabindex="0" data-select-viewport>
        <div class="settings-content settings-row-column">
          {#if location.section === 'accounts'}
            {@render accounts()}
          {:else if location.section === 'maintenance'}
            {@render maintenance()}
          {:else if location.section}
            {@render children()}
          {:else if location.admin}
            {@render administrator()}
          {:else}
            {@render personal()}
          {/if}
        </div>
      </div>
    </SettingsPanels>
  </div>
  {#if footer}<footer class="settings-footer settings-row-column">{@render footer()}</footer>{/if}
  {#if location.section}{@render dialogs?.()}{/if}
</div>

<style>
  .settings-frame {
    display: grid;
    grid-template-rows: var(--segment-height) minmax(0, 1fr) auto;
    inline-size: min(100%, var(--auth-width));
    block-size: 100%;
    min-block-size: 0;
  }
  .settings-pages { display: grid; min-block-size: 0; min-inline-size: 0; }
  .settings-scroll { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  .settings-footer { display: grid; align-items: center; min-block-size: var(--segment-height); }
  .settings-content {
    display: grid;
    align-content: start;
    gap: var(--settings-group-gap);
    padding-block: var(--auth-gap) var(--settings-group-gap);
    min-inline-size: 0;
  }
  .overview-label { flex: 1; min-inline-size: 0; }
  .overview-note { flex: 0 1 auto; max-inline-size: 42%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .overview-note + .menu-chevron { margin-inline-start: 0; }
</style>
