<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import ServiceDisclosure from '#lib/auth/ui/ServiceDisclosure.svelte';
  import SettingsPanels from '#lib/ui/cards/editor/SettingsPanels.svelte';
  import { useClient } from '#lib/ui/client-context.js';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon, { type IconName } from '#lib/ui/components/Icon.svelte';
  import type { SettingsPage } from './navigation.js';
  import QuickAccessStatus from './QuickAccessStatus.svelte';
  import { settingsPageSlide } from './page-motion.js';
  import { settingsTitles, type SettingsSection } from './sections.js';
  import './settings-surface.css';

  let { location, quickAccount, appearanceNote, privacyNote, libraryOnly, showAnalytics, showAdmin, returnFromPersonalise = false,
    saveForm, busy, dirty, onclose, onback, children, footer, dialogs }: {
    location: Pick<SettingsPage, 'key' | 'title' | 'depth' | 'admin' | 'quick' | 'section'> & { parent?: string };
    quickAccount: { name: string; avatar?: string | null; href?: string; canSwitch: boolean;
      showStatus: boolean; linkedHomes: boolean; showPlanning: boolean };
    appearanceNote: string;
    privacyNote: string;
    libraryOnly: boolean;
    showAnalytics: boolean;
    showAdmin: boolean;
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
  const profileControlsId = `${titleId}-profile`;
  const { preview } = useClient();
  let profileExpanded = $state(false);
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

{#snippet shortcut(label: string, icon: IconName, href: string)}
  <AuthSurface>{@render row(label, icon, href)}</AuthSurface>
{/snippet}

{#snippet shortcuts()}
  {@const hasProfileActions = !!(quickAccount.href || quickAccount.showStatus || quickAccount.canSwitch)}
  <AuthSurface>
    {#if hasProfileActions}
      <button class="menu-row quick-profile-identity" type="button" aria-label={`Profile options for ${quickAccount.name}`}
        aria-expanded={profileExpanded} aria-controls={profileControlsId} onclick={() => profileExpanded = !profileExpanded}>
        <AccountIdentity name={quickAccount.name} avatar={quickAccount.avatar} />
        <span class="menu-chevron profile-chevron" class:expanded={profileExpanded} aria-hidden="true"><Icon name="right" size={16} /></span>
      </button>
      <ServiceDisclosure id={profileControlsId} expanded={profileExpanded} liveBackdrop>
        {#if quickAccount.href}{@render row('View profile', 'user', quickAccount.href)}{/if}
        {#if quickAccount.showStatus}<QuickAccessStatus />{/if}
        {#if quickAccount.canSwitch}{@render row('Switch profile', 'logout', '/home-profiles')}{/if}
      </ServiceDisclosure>
    {:else}
      <div class="menu-row settings-display-row quick-profile-identity">
        <AccountIdentity name={quickAccount.name} avatar={quickAccount.avatar} />
      </div>
    {/if}
    {#if !quickAccount.canSwitch}
      <form class="quick-profile-action" method="POST" action="/logout" onsubmit={event => { if (preview) event.preventDefault(); }}>
        <Button class="inset-row-action" emphasis="subtle" type="submit" icon="logout" iconSize={16} label="Sign out" title="Sign out" />
      </form>
    {/if}
  </AuthSurface>
  {#if quickAccount.showPlanning}{@render shortcut('Planning', 'list', '/planning')}{/if}
  {#if quickAccount.linkedHomes}{@render shortcut('Linked homes', 'link', '/home-profiles/linked')}{/if}
{/snippet}

{#snippet personal()}
  <AuthSurface>
    {@render sectionRow('account')}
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
    <nav class="settings-chrome settings-page-controls settings-row-column" aria-label={location.quick ? 'Quick access navigation' : location.admin ? 'Admin navigation' : 'Settings navigation'}>
      <div class="settings-leading-action" data-detail-back={location.parent ? '' : undefined}>
        <AuthSurface anchor>
          <Button href={location.parent} onclick={location.parent ? onback : onclose} size="segment" icon="arrowLeft"
            class="settings-chrome-button" label={location.parent ? 'Back' : 'Close ' + location.title} />
        </AuthSurface>
      </div>
      <h1 class="settings-page-title" class:sr-only={location.quick} id={titleId} bind:this={heading} tabindex="-1" use:focusReturnedHeading>{location.title}</h1>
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
          {:else}
            {@render shortcuts()}
            <section class="settings-root-group" aria-label="Personal">
              {#if showAdmin}<h2 class="settings-group-title">Personal</h2>{/if}
              {@render personal()}
            </section>
            {#if showAdmin}
              <section class="settings-root-group" aria-label="Admin">
                <h2 class="settings-group-title">Admin</h2>
                {@render administrator()}
              </section>
            {/if}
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
  .settings-root-group { display: grid; gap: var(--auth-action-gap); }
  .quick-profile-action { justify-self: end; }
  .quick-profile-identity :global(.menu-action-label > span) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .profile-chevron { transition: transform var(--motion) var(--ease); }
  .profile-chevron.expanded { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { .profile-chevron { transition: none; } }
</style>
