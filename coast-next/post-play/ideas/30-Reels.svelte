<!-- 30. For when you do not want to choose. Three reels, how long, what mood and what kind, and one pull. Hold a reel still to keep what it says, and pull the rest again. -->
<script module lang="ts">
  export const idea = { group: 'Wilder', name: 'Pull for something', says: 'Three reels: how long, what mood, what kind. One pull. Hold a reel to keep it and pull the rest again.' };
</script>
<script lang="ts">
  import { Button, Card, Rating, Stack, Surface, Swap, Text } from '../../../coastal';
  import { Back, Next, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const reels = [{ name: 'How long', list: ['20 minutes', 'An episode', '90 minutes', 'A long one'] }, { name: 'What mood', list: ['Light', 'Tense', 'Strange', 'Warm', 'Loud'] }, { name: 'What kind', list: ['New to you', 'An old favourite', 'What friends watch', 'From your Later'] }];
  let at = $state([1, 2, 0]), held = $state([false, false, false]), spins = $state(0), turning = $state(false);
  const pull = () => { if (turning) return; turning = true; let left = 9; const timer = setInterval(() => { at = at.map((one, i) => (held[i] ? one : (one + 1 + Math.floor(Math.random() * 2)) % reels[i]!.list.length)); left -= 1; if (!left) { clearInterval(timer); turning = false; spins += 1; } }, 90); };
  const won = $derived(shelf[(at[0]! * 7 + at[1]! * 3 + at[2]! * 11 + spins) % shelf.length]!);
</script>

<Back art={won.wide} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>After {it.name}</Text><Text as="h2" role="hero">Pull for something</Text></Stack>
  <div class="machine">
    <div class="reels">{#each reels as { name, list }, i (name)}
      <Stack center gap="nest"><Text role="small" quiet>{name}</Text>
        <Surface material="glass" size="panel" nest><div class="reel"><Text quiet>{list[(at[i]! + list.length - 1) % list.length]}</Text><Swap id={list[at[i]!]!} what={list[at[i]!]!}>{#snippet children(word)}<Text role="title">{word}</Text>{/snippet}</Swap><Text quiet>{list[(at[i]! + 1) % list.length]}</Text></div></Surface>
        <Button size="small" material="none" icon={held[i] ? 'pin' : 'unpin'} label={held[i] ? 'Kept' : 'Keep'} pressed={held[i]} onclick={() => { held[i] = !held[i]; }} />
      </Stack>
    {/each}</div>
    <div class="pull"><Button size="large" tinted icon="shuffle" label="Pull" onclick={pull} /></div>
    <div class="result"><Swap id={won.id} what={won}>{#snippet children(won)}<div class="won"><Card art={won.tall} name={won.name} onclick={now.again} /><Stack gap="nest"><Text quiet counts>{won.match}% match</Text><Text as="h3" role="title">{won.name}</Text><Text quiet>{won.why}</Text><Stack across gap="nest"><Button material="clear" icon="play" label="Play" onclick={now.again} /><Button bare material="none" icon="bookmark" label="Later" onclick={() => {}} /></Stack></Stack></div>{/snippet}</Swap></div>
  </div>
  <div class="foot"><Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack><Next {now} bare /></div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--space-gap); }
  .machine { display: flex; align-items: center; justify-content: center; gap: var(--space-edge); }
  .reels { flex: none; display: flex; gap: var(--space-gap); }
  .pull { flex: none; }
  .reel { display: grid; justify-items: center; align-content: center; gap: var(--space-gap); width: var(--size-dial); min-width: var(--size-dial); height: var(--size-dial); text-align: center; white-space: nowrap; }
  .won { display: flex; align-items: center; gap: var(--space-gap); width: var(--size-panel); }
  .result { flex: none; position: relative; width: var(--size-panel); min-width: 0; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
