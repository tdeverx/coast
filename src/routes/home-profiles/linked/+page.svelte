<script lang="ts">
  import { enhance } from '$app/forms';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import AccountIdentity from '#lib/auth/ui/AccountIdentity.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import type { PageProps } from './$types';
  let {data,form}:PageProps = $props();
</script>

<svelte:head><title>Linked homes · Coast</title></svelte:head>
<div class="content route-content">
  <section class="auth-stack">
    <h1>Linked homes</h1>
    {#if data.homes.length}
      <AuthSurface>
        {#each data.homes as home (home.id)}
          <form method="POST" use:enhance class="menu-row">
            <input type="hidden" name="id" value={home.id} />
            <AccountIdentity name={home.name} />
            <Button size="segment" type="submit" danger>Unlink</Button>
          </form>
        {/each}
      </AuthSurface>
    {:else}
      <p>Your Coast account has no linked homes.</p>
    {/if}
    {#if form && 'error' in form}<p role="alert">{form.error}</p>{/if}
  </section>
</div>
