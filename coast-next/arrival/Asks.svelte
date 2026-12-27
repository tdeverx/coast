<!-- What a step asks for. The same in every take, only the room round it differs. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Group, Pin, screen, Stack } from '../../coastal';
  import type { Arrival, StepId } from './arrival.svelte';
  let { arrival, step }: { arrival: Arrival; step: StepId } = $props();
  const { values } = $derived(arrival), pill = $derived(arrival.take === 'pill');
  const made = $derived(step === 'safe');
  /** The pill says it over the line, so that stays one line. */
  const wrong = $derived(pill ? undefined : arrival.error);
  const door = $derived(step === 'how' && arrival.stranger);
  const go: Partial<Record<StepId, string>> = { door: 'Continue', password: 'Sign in', recovery: 'Sign in', you: 'Continue', choose: 'Continue', picture: 'Continue', titles: 'Connect', library: 'Connect', email: 'Connect' };
  let pin = $state<Pin>();
  $effect(() => { if (['code', 'second'].includes(step)) void pin?.focus(); });
</script>

{#snippet ways()}
  <Cell icon="fingerprint" label="Passkey" line={arrival.passkeys ? undefined : 'Needs https'} disabled={!arrival.passkeys} busy={arrival.busy} onclick={arrival.passkey} />
  {#if arrival.mails}<Cell icon="mail" label="Email code or link" onclick={() => arrival.go('code')} />{/if}
  <Cell icon="key" label="Password" onclick={() => arrival.go(made ? 'choose' : 'password')} />
{/snippet}
{#snippet others()}
  {#if arrival.mails}<Cell icon="mail" label="Email me a code" onclick={() => arrival.go('code')} />{/if}
  <Cell icon="ticket" label="Recovery code" onclick={() => arrival.go('recovery')} />
{/snippet}
{#snippet fields()}<Cells label={arrival.title} disabled={arrival.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
  {#each arrival.asked as { key, label, icon, kind, autocomplete, note } (key)}<Cell {icon} {label}><Field first {kind} {autocomplete} {note} name={key} bind:value={values[key]} /></Cell>{/each}
</Cells>{/snippet}

{#if door}
  <Stack onsend={() => { arrival.values.username ||= 'morgan'; arrival.front = 'morgan'; arrival.go('password'); }}><Cells label="Someone else"><Cell icon="user" label="Username or email"><Field first name="username" autocomplete="username" bind:value={values.username} /></Cell></Cells><Button submit wide tinted icon="arrow" label="Continue" /></Stack>
{:else if step === 'how' || step === 'safe'}
  {#if pill}<Stack center><Group gap={screen.phone ? 'nest' : 'gap'}>
    {#if arrival.passkeys}<Button icon="fingerprint" label="Passkey" busy={arrival.busy} onclick={arrival.passkey} />{/if}
    {#if arrival.mails}<Button icon="mail" label="Email" onclick={() => arrival.go('code')} />{/if}
    <Button icon="key" label="Password" onclick={() => arrival.go(made ? 'choose' : 'password')} />
  </Group></Stack>
  {:else}<Cells label="Ways to sign in" state={wrong ? 'wrong' : undefined} message={wrong}>{@render ways()}</Cells>{/if}
{:else if step === 'code' || step === 'second'}
  <Stack center>
    <Pin many={6} sent size="control" label={arrival.line ?? 'Code'} onfull={arrival.code} bind:this={pin} />
    {#if step === 'code'}<Button material="none" icon="retry" label="Send it again" pressed={arrival.resent} whenOn={{ icon: 'check', label: 'Sent' }} onclick={() => (arrival.resent = true)} />
    {:else}<Button material="none" icon="more" label="Another way" menu={others} />{/if}
  </Stack>
{:else if step === 'invite'}<Button wide tinted icon="arrow" label={arrival.way === 'claim' ? 'Make it yours' : 'Join'} onclick={() => arrival.go('you')} />
{:else if step === 'old'}<Button wide icon="user" label="Sign in instead" onclick={() => arrival.start('fresh')} />
{:else if step === 'ready'}
  <Stack>
    <Cells label="More to set up">
      {#if arrival.way === 'server'}
        <Cell icon="library" label="Jellyfin" value={arrival.done.library ? 'Connected' : 'Later'} opens onclick={() => arrival.go('library')} />
        <Cell icon="mail" label="Email" value={arrival.done.email ? 'Connected' : 'Later'} opens onclick={() => arrival.go('email')} />
        <Cell icon="image" label="Your picture" value={arrival.done.picture ? 'Picked' : 'Later'} opens onclick={() => arrival.go('picture')} />
      {:else}
        <Cell icon="library" label="Jellyfin" value="Made for you" />
        <Cell icon="history" label="Trakt" value={arrival.done.trakt ? 'Connected' : 'Later'} opens onclick={() => (arrival.done.trakt = !arrival.done.trakt)} />
      {/if}
    </Cells>
    <Button wide tinted icon="arrow" label="Open Coast" onclick={arrival.land} />
  </Stack>
{:else if step !== 'who'}
  <Stack onsend={arrival.send}>
    {#if pill}<Group gap="nest" wide>{@render fields()}<Button bare submit icon="arrow" label={go[step] ?? 'Continue'} busy={arrival.busy} /></Group>
    {:else}{@render fields()}<Button submit wide tinted icon="arrow" label={go[step] ?? 'Continue'} busy={arrival.busy} />{/if}
  </Stack>
  {#if arrival.take === 'side' && step === 'door'}<Cells title="Or">
    <Cell icon="fingerprint" label="Passkey" onclick={arrival.passkey} />
    {#if arrival.mails}<Cell icon="mail" label="Email code or link" onclick={() => arrival.go('code')} />{/if}
  </Cells>{/if}
{/if}
