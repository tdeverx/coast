<!-- Idea 17: the picked ideas as one flow. For people 4 leads to 1 and 9, 9 to 2, 6 and 7, and 8 is the pill. For admins 15 leads to 13, and 13 to 16. -->
<script lang="ts">
  import { Button, Card, Rows, Stack, Text } from '../../coastal';
  import { clearOf, steps, type Asks } from './asks.svelte';
  import Clearing from './new/Clearing.svelte';
  import Way from './new/Way.svelte';
  import Ideas from './Ideas.svelte';
  let { at, asks, go, back }: {
    /** `ask`, `pick`, `list`, `change`, `follow:` with a request, `people`, `answer:` or `why:` with one that waits. */
    at: string; asks: Asks; go: (to: string) => void; back: () => void;
  } = $props();
  const [what, id] = $derived(at.split(':') as [string, string?]);
  /** What a page was about stays on it while it leaves. */
  // svelte-ignore state_referenced_locally
  const wanted = asks.waits.find((one) => one.id === at.split(':')[1]);
  const mine = $derived(asks.mine.find((one) => one.id === id));
  const sent = () => go('list');
</script>

{#if what === 'ask'}<Ideas n={4} {asks} onsent={sent} onchange={() => {}} onback={back} onpick={() => go('pick')} />
{:else if what === 'pick'}<Ideas n={1} {asks} onsent={sent} onchange={() => {}} onback={back} />
{:else if what === 'list'}<Ideas n={9} {asks} onsent={sent} onchange={() => go('change')} onback={back} onopen={(one) => go(`follow:${one}`)} />
{:else if what === 'change'}<Ideas n="change" {asks} onsent={sent} onchange={() => {}} onback={back} />
{:else if what === 'follow' && mine}
  {@const { step, done = 0, fresh } = mine}
  <Stack>
    <Card size="alone" shape="poster" name={mine.name}>{#snippet picture()}<Clearing name={mine.name} art={mine.tall} clear={clearOf(mine)} />{/snippet}</Card>
    <Stack center gap="tight"><Text role="title">{steps[step]}</Text><Text quiet>{mine.what}</Text></Stack>
    {#if step === 3}<Button tinted wide size="large" tone="success" icon="play" label="Play" />
    {:else if step === 0}<Stack across gap="nest" center>{#if fresh}<Button label="Change" onclick={() => go('change')} />{/if}<Button tinted tone="danger" label="Cancel" onclick={() => { asks.drop(mine.id); back(); }} /></Stack>{/if}
    <Way at={step + (step === 2 ? done : step === 3 ? 0.99 : 0.5)} steps={[
      { name: 'You asked', line: fresh ? 'Just now' : 'Today at 14:02', icon: 'send' }, { name: step > 0 ? 'Morgan said yes' : 'An answer', line: step > 0 ? 'Today at 14:20' : 'Usually within a day', icon: 'check' },
      { name: 'On its way', line: step === 2 ? `${Math.round(done * 100)}%, about 20 minutes` : step > 2 ? 'Took 42 minutes' : undefined, icon: 'download' }, { name: 'Ready to watch', line: step > 2 ? 'Today at 15:06' : undefined, icon: 'play' },
    ]} />
  </Stack>
{:else if what === 'people'}
  {#if asks.last}<Stack><Rows label="Answered" notes={[{ id: 'last', title: asks.last.says, line: asks.last.who, icon: asks.last.no ? 'close' : 'check', tone: asks.last.no ? 'danger' : 'success', ends: asks.last.ends, actions: [{ text: 'Undo', icon: 'undo', runs: true, run: asks.takeBack }] }]} /></Stack>{/if}
  <Ideas n={15} {asks} onsent={sent} onchange={() => {}} onback={back} onopen={(one) => { asks.picks = [4, 5]; asks.sharp = false; go(`answer:${one}`); }} />
{:else if what === 'answer' && wanted}<Ideas n={13} {asks} {wanted} onsent={() => go('people')} onchange={() => go(`why:${wanted.id}`)} onback={back} />
{:else if what === 'why' && wanted}<Ideas n={16} {asks} {wanted} onsent={() => go('people')} onchange={() => {}} onback={back} />{/if}
