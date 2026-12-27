<script lang="ts">
  import { enhance } from '$app/forms';
  import { page } from '$app/state';
  import { signInAction, type SecondStep } from '#lib/auth/sign-in.js';
  import { reportFailure } from '#lib/ui/client-context.js';
  import Button from '#lib/ui/components/Button.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import AuthSurface from './AuthSurface.svelte';

  type SubmitFunction = NonNullable<Parameters<typeof enhance>[1]>;
  /** What the classic sign-in asks after a password, for an account that wants more than that. */
  let { token, ways, way = ways[0], sent = false, error }: { token: string; ways: SecondStep[]; way?: SecondStep; sent?: boolean; error?: string } = $props();
  const label = $derived(way === 'recovery' ? 'Recovery code' : way === 'email' ? 'Code from the email' : 'Code from your app');
  const others = $derived(ways.filter((other) => other !== way || way === 'email'));
  const names = $derived({ app: 'Use your app', email: sent && way === 'email' ? 'Email another code' : 'Email a code', recovery: 'Use a recovery code' });
  let busy = $state(false);
  const submit: SubmitFunction = () => { busy = true; return async ({ update }) => { try { await update({ reset: false }); } finally { busy = false; } }; };
  reportFailure(() => error);
</script>

{#snippet kept(way: SecondStep)}
  <input type="hidden" name="token" value={token} /><input type="hidden" name="ways" value={ways.join(' ')} /><input type="hidden" name="way" value={way} />
{/snippet}
<div class="auth-stack">
  <h1 class="sr-only">Second step</h1>
  {#if way !== 'email' || sent}
    <form method="POST" action={signInAction('step', page.url)} class="access-form" use:enhance={submit}>
      {@render kept(way)}
      <AuthSurface>
        <InlineField {label} icon="key">
          {#key way}<input name="code" required autocomplete={way === 'recovery' ? 'off' : 'one-time-code'} inputmode={way === 'recovery' ? 'text' : 'numeric'} maxlength="40" placeholder={label} />{/key}
        </InlineField>
      </AuthSurface>
      <div class="auth-actions"><AuthSurface anchor><Button size="segment" type="submit" icon="arrow" label="Continue" title="Continue" disabled={busy} /></AuthSurface></div>
    </form>
  {/if}
  {#if error}<p class="small" role="alert">{error}</p>{/if}
  <div class="auth-actions">
    {#each others as other (other)}
      <form method="POST" action={signInAction('other', page.url)} use:enhance={submit}>{@render kept(other)}<AuthSurface anchor><Button size="segment" type="submit" disabled={busy}>{names[other]}</Button></AuthSurface></form>
    {/each}
  </div>
</div>

<style>
  .access-form { display: grid; gap: var(--auth-gap); }
</style>
