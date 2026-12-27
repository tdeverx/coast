<script lang="ts">
  import { onMount } from 'svelte';
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { signInAction } from '#lib/auth/sign-in.js';
  import AccountAccess from '#lib/auth/ui/AccountAccess.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import SecondStep from '#lib/auth/ui/SecondStep.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import type { PageProps } from './$types';
  let {form}: PageProps = $props();
  const error = $derived(form && 'error' in form ? form.error : undefined);
  const step = $derived(form && 'step' in form ? form.step : undefined);
  /** Out of a letter. It opens Coast only once someone presses, because mail programs look at links by themselves. */
  let link = $state<string>();
  onMount(() => {
    const url = new URL(location.href), found = new URLSearchParams(url.hash.slice(1)).get('link');
    if (!found) return;
    url.hash = ''; link = found;
    void goto(url,{shallow:true,replace:true,state:page.state});
  });
</script>
<svelte:head><title>Sign in · Coast</title></svelte:head>
{#if step}
  <SecondStep {...step} {error} />
{:else if link && !error}
  <form method="POST" action={signInAction('link', page.url)} class="auth-stack" use:enhance>
    <input type="hidden" name="link" value={link} />
    <div class="auth-actions"><AuthSurface anchor><Button size="segment" type="submit" icon="arrow">Sign in to Coast</Button></AuthSurface></div>
  </form>
{:else}
  <AccountAccess {error} />
{/if}
