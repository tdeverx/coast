<!-- Signing in and signing up, as in Coast: the same lines, a few more for someone new. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Stack, Swap } from '../../coastal';
  let fresh = $state(false), name = $state(''), secret = $state(''), again = $state(''), shown = $state(''), code = $state('');
  let taken = $state<'busy' | 'good'>(), invited = $state<'busy' | 'good' | 'wrong'>(), sending = $state(false), refused = $state(false);
  const rules = $derived([{ label: 'At least 8 letters', met: secret.length >= 8 }, { label: 'A capital and a small letter', met: /[a-z]/.test(secret) && /[A-Z]/.test(secret) }, { label: 'A number or a sign', met: /[^a-zA-Z]/.test(secret) }]);
  const strong = $derived(rules.every(({ met }) => met));
  const ready = $derived(!!name && !!secret && (!fresh || (strong && again === secret && invited === 'good')));
  const look = () => { taken = name && fresh ? 'busy' : undefined; if (taken) setTimeout(() => (taken = 'good'), 1200); };
  const ask = () => { invited = code ? 'busy' : undefined; if (code) setTimeout(() => (invited = code.length > 3 ? 'good' : 'wrong'), 1200); };
  function send() {
   
    sending = true; refused = false;
    setTimeout(() => { sending = false; refused = !fresh; }, 1600);
  }
</script>

<Stack onsend={send}>
  <Cells title={fresh ? 'Sign up' : 'Sign in'} disabled={sending} state={refused ? 'wrong' : undefined} message={refused ? 'That name and password don’t go together.' : undefined}>
    <Swap id={fresh ? 'new' : undefined} what={fresh || undefined}>{#snippet children()}<Cell icon="ticket" label="Invite code"><Field bind:value={code} required state={invited} message={invited === 'wrong' ? 'This code is not known here' : invited === 'good' ? 'Rowan invited you' : undefined} onchange={() => (invited = undefined)} ondone={ask} /></Cell>{/snippet}</Swap>
    <Cell icon="user" label="Username"><Field bind:value={name} required autocomplete="username" state={fresh ? taken : undefined} message={taken === 'good' ? 'This name is free' : undefined} onchange={() => (taken = undefined)} ondone={look} /></Cell>
    <Swap id={fresh ? 'new' : undefined} what={fresh || undefined}>{#snippet children()}<Cell icon="userCheck" label="Display name"><Field bind:value={shown} note="Optional" autocomplete="name" /></Cell>{/snippet}</Swap>
    <Cell icon="key" label="Password"><Field kind="password" bind:value={secret} required autocomplete={fresh ? 'new-password' : 'current-password'} rules={fresh ? rules : undefined} state={!fresh ? undefined : !secret ? 'info' : strong ? 'good' : 'wrong'} message={fresh ? 'What it needs' : undefined} /></Cell>
    <Swap id={fresh ? 'new' : undefined} what={fresh || undefined}>{#snippet children()}<Cell icon="key" label="Once more" disabled={!strong}><Field kind="password" bind:value={again} required autocomplete="new-password" state={!again ? undefined : again === secret ? 'good' : 'wrong'} message={again === secret ? 'The same' : 'Not the same yet'} /></Cell>{/snippet}</Swap>
  </Cells>
  <Stack across>
    <Button label={fresh ? 'Sign in' : 'Sign up'} onclick={() => { fresh = !fresh; refused = false; }} />
    <Button submit wide tinted icon="arrow" label="Continue" disabled={!ready} busy={sending} />
  </Stack>
</Stack>
