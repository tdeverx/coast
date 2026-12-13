<script lang="ts">
  import { enhance } from '$app/forms';
  import { onMount } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import SegmentPanels from '#lib/auth/ui/SegmentPanels.svelte';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import Brand from '#lib/ui/components/Brand.svelte';
  import type { PageProps } from './$types';

  let { data, form }: PageProps = $props();
  let busy = $state(false), hydrated = $state(false), ready = $state(false);
  onMount(() => { hydrated = true; });
  const options = $derived([
    { value:'admin', label:'Admin', href:'/setup?step=admin', disabled:busy },
    { value:'catalogue', label:'Catalogue', href:'/setup?step=catalogue', disabled:busy || data.accountRequired },
    { value:'start', label:'Start', href:'/setup?step=start', disabled:busy || data.accountRequired || data.catalogueRequired },
  ]);
  const index = $derived(options.findIndex(option => option.value === data.step));
  const routes = [
    { href:'/settings/users?view=invites', label:'Invite members', icon:'friends' },
    { href:'/settings/integrations', label:'Connect services', icon:'server' },
    { href:'/settings/backups', label:'Manage backups', icon:'collection' },
  ] as const;
  const submit: NonNullable<Parameters<typeof enhance>[1]> = ({cancel}) => {
    if (busy) return cancel();
    busy = true;
    form = null;
    return async ({ update }) => {
      try { await update({reset:false}); } finally { busy = false; }
    };
  };
</script>

<svelte:head><title>Set up Coast</title></svelte:head>
<div class="auth-stack">
  {#if data.step === 'blocked'}
    <header><Brand/><h1>Setup is incomplete</h1><p>Ask a Coast administrator to connect TMDB.</p></header>
    <form method="POST" action="/logout"><Button type="submit">Sign out</Button></form>
  {:else}
    <SegmentPanels {index}>
      {#snippet children(panel)}
        <div class="stage">
          {#if panel === 0}
            <header><Brand/><h1>{data.accountRequired ? 'Create an admin account' : 'Administrator'}</h1>
              <p>{data.accountRequired ? 'You’ll manage this server and invite members.' : 'Signed in as ' + data.adminName}</p>
            </header>
            {#if data.accountRequired}
              <form id="first-admin" method="POST" action="?/account" use:enhance={submit}>
                <AuthSurface>
                  <AccountFields menuRows progressive={hydrated} bind:registerReady={ready}/>
                  <InlineField label="Email (optional)" icon="atSign">
                    <input name="email" type="email" autocomplete="email" placeholder="Email (optional)" />
                  </InlineField>
                </AuthSurface>
              </form>
            {:else}
              <form method="POST" action="/logout"><Button type="submit" emphasis="subtle">Sign out</Button></form>
            {/if}
          {:else if panel === 1}
            <header><Brand/><h1>{data.catalogueRequired ? 'Connect TMDB' : 'TMDB connected'}</h1>
              <p>Coast uses TMDB to identify movies, shows and episodes.</p>
            </header>
            {#if data.catalogueRequired}
              <form id="catalogue" method="POST" action="?/tmdb" use:enhance={submit}>
                <AuthSurface>
                  <InlineField label="TMDB API key or read access token" icon="key">
                    <input name="tmdbCredential" type="password" autocomplete="off" maxlength="4096" required placeholder="API key or read access token" />
                  </InlineField>
                  <a class="menu-row" href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">
                    <Icon name="key"/><span class="menu-row-copy">Open TMDB API settings</span><Icon name="right"/>
                  </a>
                </AuthSurface>
              </form>
            {/if}
          {:else}
            <header><Brand/><h1>Getting started</h1><p>Coast is ready. You can also do these later in Settings.</p></header>
            <AuthSurface>
              {#each routes as route}
                <a class="menu-row" href={route.href} data-sveltekit-reload>
                  <Icon name={route.icon}/><span class="menu-row-copy">{route.label}</span><Icon name="right"/>
                </a>
              {/each}
            </AuthSurface>
          {/if}
        </div>
      {/snippet}
    </SegmentPanels>
    {#if form?.error}<p class="small" role="alert">{form.error}</p>{/if}
    {#if busy}<p class="small" role="status">{index === 0 ? 'Creating your account…' : 'Checking credentials…'}</p>{/if}
    <nav class="onboarding-nav" aria-label="Setup navigation">
      {#if index > 0}
        <AuthSurface anchor><Button size="segment" icon="arrowLeft" href={options[index-1].href} disabled={busy} label={'Back to '+options[index-1].label}/></AuthSurface>
      {:else}<span class="spacer"></span>{/if}
      <AuthSurface anchor><SegmentedControl label="Setup progress" {options} value={data.step}/></AuthSurface>
      <AuthSurface anchor>
        {#if data.accountRequired}
          <Button size="segment" icon="arrow" type="submit" form="first-admin" label="Create admin account" title="Create admin account" disabled={busy || hydrated && !ready}/>
        {:else if index === 1 && data.catalogueRequired}
          <Button size="segment" icon="arrow" type="submit" form="catalogue" label="Connect TMDB" title="Connect TMDB" disabled={busy}/>
        {:else}
          <Button size="segment" icon="arrow" label={index === 2 ? 'Open Coast' : 'Continue'} title={index === 2 ? 'Open Coast' : 'Continue'} href={options[index+1]?.href ?? '/for-you'}/>
        {/if}
      </AuthSurface>
    </nav>
  {/if}
</div>
<style>
  .auth-stack {grid-template-columns:minmax(0,1fr);}
  @media(max-width:359px) { .onboarding-nav {--segment-padding-inline:8px;} }
  .stage {display:grid;gap:var(--auth-gap);}
  header {text-align:center;display:grid;justify-items:center;gap:var(--auth-gap);padding-bottom:var(--auth-gap);}
  header :global(.brand) {margin-bottom:var(--auth-gap);}
  header p, .small {color:var(--muted);font-size:var(--text-sm);text-align:center;margin:0;}
  .menu-row-copy {flex:1;}
  .spacer {width:var(--segment-height);}
</style>
