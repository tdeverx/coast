<!-- What one step asks for, as a page in the sidebar. The same pieces as in Settings, so what you fill in here looks the same there. -->
<script lang="ts">
  import { Button, Cell, Cells, Faces, Field, Heads, Pin, Profile, Stack, Swap, Text } from '../../coastal';
  import { rules } from '../settings/security.svelte';
  import Picture from '../settings/yours/Picture.svelte';
  import { people } from '../hub/people';
  import type { Arrival, StepId } from './arrival.svelte';
  let { arrival, step }: { arrival: Arrival; step: StepId } = $props();
  const { values, picking, hub } = $derived(arrival), line = $derived(arrival.lineOf(step));
  const go: Partial<Record<StepId, string>> = { door: 'Sign in', password: 'Sign in', recovery: 'Sign in', titles: 'Connect', library: 'Connect', email: 'Connect' };
  const signs = $derived(step === 'code' || step === 'second');
  const met = $derived(rules(values.password)), all = $derived(met.every(({ met }) => met));
  let pin = $state<Pin>(), own = $state<Pin>(), fan = $state<Faces>();
  // What a step is about can be typed at once, and whoever just typed a code goes on from their own face.
  $effect(() => { if (signs) void pin?.focus(); });
  $effect(() => { if (step === 'who') fan?.focus(); });
  $effect(() => { if (picking.asking && !picking.wrong) void own?.focus(); });
</script>

{#snippet passkey()}<Cell icon="fingerprint" label="Passkey" busy={arrival.busy} onclick={arrival.passkey} />{/snippet}
{#snippet mail()}{#if arrival.mails}<Cell icon="mail" label="Email code or link" onclick={arrival.letter} />{/if}{/snippet}
{#snippet others()}
  {#if arrival.mails}<Cell icon="mail" label="Email me a code" onclick={() => arrival.go('code')} />{/if}
  <Cell icon="ticket" label="Recovery code" onclick={() => arrival.go('recovery')} />
{/snippet}
{#snippet fields()}<Stack onsend={arrival.send}>
  <Cells label={arrival.titleOf(step)} disabled={arrival.busy} state={arrival.error ? 'wrong' : undefined} message={arrival.error}>
    {#if step === 'you' && arrival.address}<Cell icon="mail" label="Email" value={arrival.address} />{/if}
    {#each arrival.asked as { key, label, icon, kind, autocomplete, note }, i (key)}{@const makes = autocomplete === 'new-password' && key === 'password'}<Cell {icon} {label}><Field first={!i} {kind} {autocomplete} {note} name={key} state={makes && values.password ? (all ? 'good' : 'info') : undefined} rules={makes && values.password ? met : undefined} bind:value={values[key]} /></Cell>{/each}
  </Cells>
  <Button submit wide tinted icon="arrow" label={go[step] ?? 'Continue'} busy={arrival.busy} />
</Stack>{/snippet}

{#if step === 'picture' || step === 'pack'}
  <Picture who={arrival.guest} pack={step === 'pack' ? arrival.pack : undefined} mine={hub.mine} running={hub.running} onopen={(id) => { arrival.pack = id; arrival.go('pack'); }} />
{:else}<Stack>
  {#if line && step !== 'invite'}<Text quiet>{line}</Text>{/if}
  {#if step === 'how'}
    <Faces as="fan" whole open people={arrival.faces} value={arrival.person.id} label="Who" bind:front={() => arrival.front, arrival.look} onopen={() => {}} onpick={(id) => { if (id === 'new') arrival.go('door'); }} />
    <Cells label="Ways to sign in" disabled={arrival.busy} state={arrival.error ? 'wrong' : undefined} message={arrival.error}>{@render passkey()}{@render mail()}<Cell icon="key" label="Password" opens onclick={() => arrival.go('password')} /></Cells>
  {:else if step === 'door'}
    {@render fields()}
    <Cells title="Or">{@render passkey()}{@render mail()}</Cells>
  {:else if step === 'password'}
    <Profile name={arrival.person.name} art={arrival.person.face} line={`@${arrival.person.id}`} />
    {@render fields()}
  {:else if signs}
    <Stack center>
      <Pin many={6} sent size="control" label="Code" onfull={arrival.code} bind:this={pin} />
      <Swap fit what={arrival.error}>{#snippet children(error)}<Text>{error}</Text>{/snippet}</Swap>
      {#if step === 'code'}<Button material="none" icon="retry" label="Send it again" pressed={arrival.resent} whenOn={{ icon: 'check', label: 'Sent' }} onclick={() => (arrival.resent = true)} />
      {:else}<Button material="none" icon="more" label="Another way" menu={others} />{/if}
    </Stack>
  {:else if step === 'who'}
    <Faces as="fan" whole open people={picking.all} value={hub.me} asks={picking.asks} label="Profiles" bind:front={() => picking.front, picking.look} onopen={() => {}} onpick={picking.pick} bind:this={fan} />
    <Swap fit="high" id={picking.asking ? picking.front : undefined} what={picking.asking ? picking.person : undefined}>{#snippet children(person)}<Stack center>
      <Pin label={`PIN for ${person.name}`} onfull={picking.check} bind:this={own} />
      <Text quiet>{picking.wrong ? 'Wrong PIN, try again' : 'Enter PIN'}</Text>
    </Stack>{/snippet}</Swap>
  {:else if step === 'invite'}
    <Heads faces={(arrival.way === 'claim' ? [people[2]!, people[0]!] : [people[3]!]).map(({ name, face }) => ({ name, art: face }))} />
    <Text quiet>{line}</Text>
    <Button wide tinted icon="arrow" label={arrival.way === 'claim' ? 'Make it yours' : 'Join'} onclick={() => arrival.go('you')} />
  {:else if step === 'old'}<Button wide icon="user" label="Sign in instead" onclick={() => arrival.start('fresh')} />
  {:else if step === 'safe'}<Cells label="Ways to sign in" disabled={arrival.busy} state={arrival.error ? 'wrong' : undefined} message={arrival.error ?? 'You can add the others later, in Security.'}>{@render passkey()}{@render mail()}<Cell icon="key" label="Password" opens onclick={() => arrival.go('choose')} /></Cells>
  {:else if step === 'ready'}
    <Cells label="More to set up">
      {#if arrival.way === 'server'}
        <Cell icon="server" label="Jellyfin" value={arrival.done.library ? 'Connected' : 'Later'} opens onclick={() => arrival.go('library')} />
        <Cell icon="mail" label="Email" value={arrival.done.email ? 'Connected' : 'Later'} opens onclick={() => arrival.go('email')} />
        <Cell icon="image" label="Picture" value={arrival.done.picture ? 'Picked' : 'Later'} opens onclick={() => arrival.go('picture')} />
      {:else}
        <Cell icon="server" label="Jellyfin" value="Made for you" />
        <Cell icon="history" label="Trakt" value={arrival.done.trakt ? 'Connected' : 'Later'} opens onclick={() => (arrival.done.trakt = !arrival.done.trakt)} />
      {/if}
      {#if arrival.done.word}<Cell icon="shield" label="Second step" value="Later" opens onclick={arrival.secure} />{/if}
    </Cells>
    <Button wide tinted icon="arrow" label="Open Coast" onclick={arrival.land} />
  {:else}
    {@render fields()}
    {#if step === 'titles'}<Cells label="Help"><Cell icon="link" label="Get a key" href="https://www.themoviedb.org/settings/api" away /></Cells>{/if}
  {/if}
</Stack>{/if}
