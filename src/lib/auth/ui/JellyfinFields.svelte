<script lang="ts">
  import type { FieldValidation } from '#lib/ui/components/Field.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  let { mode, serverUrl = $bindable(''), jellyfinName = $bindable(''), jellyfinPassword = $bindable('') }: {
    mode: 'server' | 'credentials'; serverUrl?: string; jellyfinName?: string; jellyfinPassword?: string;
  } = $props();
  const validServer = $derived(URL.canParse(serverUrl) && /^https?:\/\//i.test(serverUrl));
  const urlStatus = $derived.by<FieldValidation>(() => {
    if (validServer) return { state: 'valid', message: 'The server address has a valid format.' };
    return { state: serverUrl ? 'invalid' : 'info', message: 'Enter the full Jellyfin address, including http:// or https://.' };
  });
  const nameStatus = $derived<FieldValidation>(jellyfinName.trim()
    ? { state: 'valid', message: 'Username entered.' }
    : { state: jellyfinName ? 'invalid' : 'info', message: 'Enter the username you use on this Jellyfin server.' });
  const passwordHint = 'Enter your Jellyfin password. Leave this blank if your account has no password.';
</script>
{#if mode === 'server'}
  <InlineField label="Jellyfin server URL" icon="link" validation={urlStatus}
    requirements={[{ icon: 'link', label: 'Server address', detail: urlStatus.message, met: serverUrl ? validServer : undefined }]}>
    <input type="url" name="serverUrl" placeholder="Server URL" bind:value={serverUrl} aria-invalid={urlStatus.state === 'invalid' || undefined} required autocomplete="url" />
  </InlineField>
{:else}
  <InlineField label="Jellyfin username" icon="user" validation={nameStatus}
    requirements={[{ icon: 'user', label: 'Account username', detail: nameStatus.message, met: jellyfinName ? !!jellyfinName.trim() : undefined }]}>
    <input name="username" placeholder="Username" bind:value={jellyfinName} aria-invalid={nameStatus.state === 'invalid' || undefined} required maxlength="250" autocomplete="section-jellyfin username" />
  </InlineField>
  <InlineField label="Jellyfin password" icon="key" validation={{ state: 'info', message: passwordHint }}
    requirements={[{ icon: 'key', label: 'Account password', detail: passwordHint, met: undefined }]}>
    <input name="password" type="password" placeholder="Password" maxlength="4096"
      autocomplete="section-jellyfin current-password" bind:value={jellyfinPassword} />
  </InlineField>
{/if}
