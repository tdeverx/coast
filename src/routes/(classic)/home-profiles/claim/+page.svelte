<script lang="ts">
  import { onMount } from 'svelte';
  import { enhance } from '$app/forms';
  import AccountFields from '#lib/ui/components/AccountFields.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import type { PageProps } from './$types';
  let { form }: PageProps = $props();
  let code = $state('');
  onMount(() => { code = window.location.hash.slice(1); });
</script>

<svelte:head><title>Claim your profile · Coast</title></svelte:head>
<div class="auth-stack">
  <h1>Claim your profile</h1>
  {#if /^[\w-]{43}$/.test(code)}
    <form class="auth-stack" method="POST" use:enhance>
      <input name="code" type="hidden" value={code} />
      <AuthSurface><AccountFields menuRows /></AuthSurface>
      {#if form?.error}<p role="alert">{form.error}</p>{/if}
      <AuthSurface anchor><Button size="segment" type="submit">Create account</Button></AuthSurface>
    </form>
  {:else}
    <p>Open the full claim link shared by your household owner.</p>
  {/if}
</div>
