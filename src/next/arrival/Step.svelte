<!-- What one step asks for, as a page in the sidebar. The same pieces as in Settings, so what you fill in here looks the same there. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Cells, Faces, Field, Media, Picker, Pin, Profile, Stack, Swap, Text } from 'coastal';
  import { spaced } from '#lib/auth/sign-in.js';
  import { passwordRules } from '#lib/auth/passwords.js';
  import Picture from '../settings/yours/Picture.svelte';
  import type { Arrival } from './arrival.svelte';
  import type { StepId } from './entries';
  let { arrival, step }: { arrival: Arrival; step: StepId } = $props();
  const { values } = $derived(arrival), line = $derived(arrival.lineOf(step)), page = $derived(arrival.page);
  const go: Partial<Record<StepId, string>> = { door: 'Sign in', password: 'Sign in', recovery: 'Sign in', address: 'Send it', titles: 'Connect', library: 'Connect', email: 'Connect' };
  const signs = $derived(step === 'code' || step === 'second'), here = $derived(arrival.step === step);
  const met = $derived(passwordRules(values.password)), all = $derived(met.every(({ met }) => met));
  const jellyfin = $derived(arrival.welcome?.jellyfin), trakt = $derived(arrival.welcome?.trakt), needs = $derived(arrival.welcome?.needs);
  // Nobody can connect what the server itself has not got.
  const nothing = $derived(!!jellyfin && !jellyfin.services.length && !jellyfin.linked && !trakt?.services.length);
  const wrong = $derived(here ? arrival.error : undefined);
  let pin = $state<Pin>();
  // What a step is about can be typed at once.
  $effect(() => { if (signs) void pin?.focus(); });
  $effect(() => { if (here && step === 'door') return arrival.offers(); });
  $effect(() => { if (here && step === 'scan') { void arrival.scanned; return untrack(arrival.scans); } });
  $effect(() => { if (here && step === 'bringing') return arrival.watch(); });
  const how = (state: string, processed: number, total: number | null) => (state === 'succeeded' ? 'Done' : state === 'failed' || state === 'cancelled' ? 'Try again' : state === 'reconnect' ? 'Sign in again' : total ? `${Math.min(100, Math.round((processed / total) * 100))}%` : 'Busy');
  /** Whether it is there, waits for the button, or can wait. */
  const library = $derived(jellyfin?.linked ? 'Connected' : arrival.makes ? 'Made for you' : needs === 'jellyfin' ? 'Needed' : 'Later');
</script>

{#snippet passkey()}{#if arrival.passkeys}<Cell icon="fingerprint" label="Passkey" onclick={arrival.passkey} />{/if}{/snippet}
{#snippet mail()}{#if arrival.mails}<Cell icon="mail" label="Email code or link" onclick={arrival.letter} />{/if}{/snippet}
{#snippet discord()}{#if page.discord}<Cell icon="chat" label="Discord" onclick={arrival.discord} />{/if}{/snippet}
{#snippet scan()}<Cell icon="phone" label="Use another device" opens onclick={() => arrival.go('scan')} />{/snippet}
{#snippet others()}
  {#if arrival.by !== 'email' && arrival.ways.includes('email')}<Cell icon="mail" label="Email me a code" onclick={() => arrival.instead('email')} />{/if}
  {#if arrival.by !== 'app' && arrival.ways.includes('app')}<Cell icon="phone" label="Authenticator app" onclick={() => arrival.instead('app')} />{/if}
  {#if arrival.ways.includes('recovery')}<Cell icon="ticket" label="Recovery code" onclick={() => arrival.instead('recovery')} />{/if}
{/snippet}
{#snippet fields()}<Stack onsend={arrival.send}>
  <Cells label={arrival.titleOf(step)} disabled={arrival.busy} state={wrong ? 'wrong' : undefined} message={wrong}>
    {#if step === 'you' && arrival.address}<Cell icon="mail" label="Email" value={arrival.address} />{/if}
    {#if step === 'library' && !arrival.server && jellyfin && jellyfin.services.length > 1}<Picker icon="server" label="Server" options={jellyfin.services.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => arrival.place?.id ?? '', (id) => (arrival.at = id as string)} />{/if}
    {#each arrival.asked as { key, label, icon, kind, autocomplete, optional, placeholder, length }, i (key)}{@const makes = autocomplete === 'new-password' && key === 'password'}<Cell {icon} {label}><Field first={!i} {kind} {autocomplete} placeholder={placeholder ?? (optional && 'Optional')} {length} required={!optional} name={key} state={makes && values.password ? (all ? 'good' : 'info') : undefined} rules={makes && values.password ? met : undefined} bind:value={values[key]} /></Cell>{/each}
  </Cells>
  <Button submit wide tinted icon="arrow" label={go[step] ?? 'Continue'} busy={arrival.busy} />
</Stack>{/snippet}

{#if step === 'picture' || step === 'pack'}
  <Picture name={arrival.name} face={arrival.face} pack={step === 'pack' ? arrival.pack : undefined} wear={arrival.wear} onopen={(id) => { arrival.pack = id; arrival.go('pack'); }} />
{:else}<Stack>
  {#if line && step !== 'invite'}<Text quiet>{line}</Text>{/if}
  {#if step === 'how'}
    <Faces as="fan" whole open people={arrival.faces} value={arrival.person.id} label="Who" bind:front={() => arrival.front, arrival.look} onopen={() => {}} />
    {#if arrival.stranger}<Button wide tinted icon="arrow" label="Continue" onclick={() => arrival.go('door')} />
    {:else}<Cells label="Ways to sign in" disabled={arrival.busy} state={wrong ? 'wrong' : undefined} message={wrong}>{@render passkey()}{@render mail()}{@render discord()}{@render scan()}<Cell icon="key" label="Password" opens onclick={() => arrival.go('password')} /></Cells>{/if}
  {:else if step === 'door'}
    {@render fields()}
    <Cells title="Or" disabled={arrival.busy}>{@render passkey()}{@render mail()}{@render discord()}{@render scan()}</Cells>
    {#if page.registrationMode === 'open'}<Cells label="New here"><Cell icon="user" label="Make an account" opens href="/register" /></Cells>{/if}
  {:else if step === 'password'}
    <Profile name={arrival.person.name} art={arrival.person.face} line={`@${arrival.person.id}`} />
    {@render fields()}
  {:else if signs}
    <Stack center>
      <Stack center gap="tight"><Pin many={6} sent label="Code" onfull={arrival.code} bind:this={pin} />
        <Swap fit said what={wrong}>{#snippet children(error)}<Text>{error}</Text>{/snippet}</Swap></Stack>
      {#if step === 'code' || arrival.by === 'email'}<Button material="none" icon="retry" label="Send it again" pressed={arrival.resent} whenOn={{ icon: 'check', label: 'Sent' }} onclick={arrival.again} />{/if}
      {#if step === 'second' && arrival.ways.length > 1}<Button material="none" icon="more" label="Another way" menu={others} />{/if}
    </Stack>
  {:else if step === 'link'}
    <Stack>
      {#if wrong}<Cells label="Sign in" state="wrong" message={wrong}><Cell icon="mail" label="Sign in another way" opens href="/login" away={false} /></Cells>
      {:else}<Button wide tinted icon="arrow" label="Sign in" busy={arrival.busy} onclick={arrival.linked} />{/if}
    </Stack>
  {:else if step === 'scan'}
    <Media size="card" shape="square" art={arrival.scan?.picture} name="The code to scan" />
    <Cells label="The code" state={wrong ? 'wrong' : undefined} message={wrong}>{#if wrong}<Cell icon="retry" label="Try again" onclick={() => arrival.scanned++} />{:else}<Cell icon="key" label="Code" value={arrival.scan && spaced(arrival.scan.code)} busy={!arrival.scan} />{/if}</Cells>
  {:else if step === 'invite'}
    {#if arrival.invite}
      {@const { inviter, inviterAvatar } = arrival.invite}
      <Stack center gap="nest">{#if inviter}<Card shape="circle" name={inviter} art={inviterAvatar ?? undefined} />{/if}<Text>{line}</Text></Stack>
      <Button wide tinted icon="arrow" label="Join" onclick={() => arrival.go('you')} />
    {:else}<Text quiet>{line}</Text>{@render fields()}{/if}
  {:else if step === 'claim'}
    <Stack center><Card shape="circle" name={arrival.name} art={arrival.face} /></Stack>
    {#if wrong}<Cells label="This link" state="wrong" message={wrong}><Cell icon="retry" label="Try again" busy={arrival.busy} onclick={arrival.claims} /></Cells>
    {:else}<Button wide tinted icon="arrow" label="Continue" busy={arrival.busy} disabled={!arrival.claim} onclick={() => arrival.go('you')} />{/if}
  {:else if step === 'claimed'}
    <Button wide tinted icon="arrow" label="Open Coast" onclick={arrival.open} />
  {:else if step === 'safe'}<Cells label="Ways to sign in" disabled={arrival.busy} state={wrong ? 'wrong' : undefined} message={wrong ?? 'You can add the others later, in Security.'}>{@render passkey()}{#if arrival.address}{@render mail()}{/if}<Cell icon="key" label="Password" opens onclick={() => arrival.go('choose')} /></Cells>
  {:else if step === 'waits'}
    <Button wide icon="logout" label="Log out" onclick={arrival.out} />
  {:else if step === 'ready'}
    <Cells label="More to set up" disabled={arrival.busy} state={wrong ? 'wrong' : undefined} message={wrong ?? (arrival.may || !arrival.welcome ? undefined : nothing ? 'Whoever runs this server still has to connect Jellyfin or Trakt.' : needs === 'trakt' ? 'This server needs your Trakt first.' : needs === 'either' ? 'This server needs your Jellyfin or Trakt first.' : 'This server needs your Jellyfin first.')}>
      {#if arrival.server}
        <Cell icon="server" label="Jellyfin" value={arrival.has.library ? 'Connected' : 'Later'} opens={!arrival.has.library} onclick={arrival.has.library ? undefined : () => arrival.go('library')} />
        {#if page.letters}<Cell icon="mail" label="Email" value={arrival.has.email ? 'Connected' : 'Later'} opens={!arrival.has.email} onclick={arrival.has.email ? undefined : () => arrival.go('email')} />{/if}
      {:else}
        {#if jellyfin?.assigned}<Cell icon="server" label="Jellyfin" value="Connect again" onclick={() => arrival.retry('assigned')} />
        {:else if jellyfin && (jellyfin.linked || jellyfin.makes || jellyfin.services.length)}{@const own = !jellyfin.linked && !!jellyfin.services.length && (!jellyfin.makes || jellyfin.makes.choice)}<Cell icon="server" label={jellyfin.name ?? 'Jellyfin'} value={library} opens={own} onclick={own ? () => arrival.go('library') : undefined} />{/if}
        {#if trakt?.linked}<Cell icon="history" label="Trakt" value="Connected" />
        {:else}{#each trakt?.services ?? [] as { id, name } (id)}<Cell icon="history" label={name} value={needs === 'trakt' ? 'Needed' : 'Later'} opens onclick={() => arrival.trakt(id)} />{/each}{/if}
        <Cell icon="image" label="Picture" value="Change" opens onclick={() => arrival.go('picture')} />
      {/if}
    </Cells>
    <Button wide tinted icon="arrow" label="Open Coast" busy={arrival.busy} disabled={!arrival.may} onclick={arrival.open} />
  {:else if step === 'bringing'}
    <Cells label={arrival.welcome?.brings ? 'What comes in' : 'What’s left to do'} state={wrong ? 'wrong' : undefined} message={wrong}>
      {#each arrival.welcome?.imports ?? [] as { kind, label, state, processed, total, error } (kind)}
        {@const stuck = state === 'failed' || state === 'cancelled'}
        <Cell icon={kind.startsWith('jellyfin') ? 'server' : 'history'} {label} line={error ?? undefined} long={!!error} value={how(state, processed ?? 0, total ?? null)} busy={!stuck && !['succeeded', 'reconnect'].includes(state)} onclick={stuck ? () => arrival.retry(kind) : undefined} />
      {/each}
    </Cells>
  {:else}
    {@render fields()}
    {#if step === 'titles'}<Cells label="Help"><Cell icon="link" label="Get a key" href="https://www.themoviedb.org/settings/api" away /></Cells>{/if}
  {/if}
</Stack>{/if}
