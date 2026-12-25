<script lang="ts">
  import { invalidate } from '$app/navigation';
  import SettingsSidebar from './SettingsSidebar.svelte';
  import type { Profile } from '#lib/auth/home-profile.js';
  import { page } from '$app/state';
  import { tick, untrack, type ComponentProps } from 'svelte';
  import { reportFailure } from '#lib/ui/client-context.js';
  import { backMediaDetails, closeMediaDetails } from '#lib/ui/media-navigation.js';
  import { api, message } from '#lib/ui/client.js';
  import type { loadSettingsData } from './data.server.js';
  import { onSettingsRefresh } from './overlay-refresh.js';
  import { settingsPage, settingsTarget, settingsTargetAllowed } from './navigation.js';
  import { layoutSettingsData, settingsUsesLayout } from './view-data.js';

  let { target, onclose, onprofiles }: {
    target: ReturnType<typeof settingsTarget>; onclose?:()=>void; onprofiles?:(value:Profile[])=>void;
  } = $props();
  let Profiles = $state<typeof import('./HomeProfileSettings.svelte').default>();
  let profileView = $state<{owner?:string; href:string; viewer:string}>();
  function closeProfiles() {
    if (onclose) onclose();
    else if ((page.state.mediaDetailDepth ?? 1) > 1) void backMediaDetails();
    else void closeMediaDetails();
  }
  function refreshProfiles(value:Profile[]) {
    onprofiles?.(value);
    if (!onprofiles && page.route.id === '/(classic)/home-profiles') void invalidate('coast:home-profiles');
  }
  let SettingsPage = $state<typeof import('./redesign/SettingsEditor.svelte').default>();
  type EditorProps = ComponentProps<NonNullable<typeof SettingsPage>>;
  const loadCardEditor = () => import('#lib/ui/cards/editor/CardLayoutEditor.svelte').then(module => module.default);
  let view = $state.raw<{
    href: string; viewer: string; data: EditorProps['data']; collectionPolicy?: EditorProps['collectionPolicy'];
    cardEditor?: Awaited<ReturnType<typeof loadCardEditor>>;
  }>();
  let error = $state('');
  let pending: AbortController | undefined;
  const href = $derived(target?.href);
  const viewer = $derived(page.data.user);
  const viewerId = $derived(viewer?.id);
  // Inside a home, or without Home profiles, an account manages only itself.
  const ownProfile = $derived(page.data.activeHomeProfile === true || page.data.linkedHomes === true);
  const ownOnly = $derived(page.data.activeHomeProfile === true || page.data.capabilities?.homeProfiles !== true);
  const allowed = $derived(target && viewer && settingsTargetAllowed(target, viewer, page.data.capabilities) &&
    (!target.profiles || target.admin || page.data.capabilities?.homeProfiles === true || ownProfile));
  const profileOpen = $derived(!!target?.profiles && !!allowed && profileView?.href === href && profileView?.viewer === viewerId);
  const open = $derived(!!target && !target.profiles && !!allowed && view?.viewer === viewerId);

  async function load(href: string, viewer: string, navigateOnError: boolean) {
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    try {
      const location = settingsPage(new URL(href, page.url.href));
      const { section } = location;
      const { user: currentUser, settingsPolicy } = page.data;
      const local = currentUser?.id === viewer && settingsPolicy && settingsUsesLayout(location, !!currentUser.access?.libraryOnly)
        ? layoutSettingsData(location, currentUser.settings, settingsPolicy) : undefined;
      if (section === 'appearance' && page.data.capabilities?.cardLayouts) void loadCardEditor().catch(() => {});
      const [component, data, cardEditor, collectionPolicy] = await Promise.all([
        SettingsPage ?? import('./redesign/SettingsEditor.svelte').then(module => module.default),
        local ?? api<Awaited<ReturnType<typeof loadSettingsData>>>(`settings/sidebar?${new URLSearchParams({target:href})}`,undefined,'GET',{signal:controller.signal}),
        section === 'personalise' ? loadCardEditor() : undefined,
        section === 'analytics-policy'
          ? api<NonNullable<EditorProps['collectionPolicy']>>('analytics/policy', undefined, 'GET', { signal: controller.signal })
          : undefined,
      ]);
      if (controller.signal.aborted || page.data.user?.id !== viewer) return;
      SettingsPage = component;
      const { user, capabilities, experimentalMusic, experimentalGaming, experimentalBooks, experimentalComics } = page.data;
      view = { href, viewer, cardEditor, collectionPolicy, data: { ...data, user, capabilities, experimentalMusic, experimentalGaming, experimentalBooks, experimentalComics } };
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
    if (target?.profiles) {
      const owner = target.profiles.owner;
      let cancelled=false;
      void import('./HomeProfileSettings.svelte').then(module => {
        if (cancelled) return;
        Profiles=module.default;
        profileView={owner,href:currentHref,viewer:id};
      }).catch(cause => {
        if (cancelled) return;
        error=message(cause);
        closeProfiles();
      });
      return () => { cancelled=true; };
    }
    untrack(() => { void load(currentHref, id, true); });
    return () => { pending?.abort(); };
  });

  $effect(() => onSettingsRefresh(async () => {
    const currentHref = href, id = viewerId;
    if (currentHref && id && allowed && !target?.profiles) await load(currentHref, id, false);
  }));

  function refreshPolicy(event: StorageEvent) {
    if (event.key === 'coast-analytics-policy-update' && allowed && href && viewerId && view?.data.section === 'analytics-policy' && view.href === href)
      void load(href, viewerId, false);
  }

  function releaseClosedView() {
    if (!href) view = undefined;
  }

  reportFailure(() => error);
</script>

<svelte:window onstorage={refreshPolicy}/>
{#if SettingsPage}
  {#each view ? [view] : [] as loaded (loaded.viewer)}
    <SettingsPage data={loaded.data} target={loaded.href} cardEditor={loaded.cardEditor} collectionPolicy={loaded.collectionPolicy}
      {open} onclose={closeMediaDetails} onclosed={releaseClosedView} />
  {/each}
{/if}

{#if Profiles && profileView}
  <SettingsSidebar open={profileOpen}
    label={ownOnly && !profileView.owner ? 'Your profile' : 'Manage profiles'} onclose={closeProfiles}
    onclosed={() => { if (!target?.profiles) profileView=undefined; }}>
    {#key profileView.href}<Profiles adminOwner={profileView.owner} ownOnly={ownOnly && !profileView.owner} onclose={closeProfiles} onprofiles={refreshProfiles} />{/key}
  </SettingsSidebar>
{/if}
