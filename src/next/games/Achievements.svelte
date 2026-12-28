<!-- Everything there is to get in a game: its picture, with a piece for each. Pressed, one says what it is for, and whether you have it is yours to say. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Cutout, Mosaic, Page, Section, Stack, Text } from 'coastal';
  import type { GameAnswer, Prize } from '#lib/games/pages.js';
  import { change } from '#lib/ui/client.js';
  import { canOf } from '../card/menu/can';
  import { told } from '../notes/told';
  import { picturesOf } from '../pictures';
  import { gotOf, wonAt } from './words';
  let { game }: { game: GameAnswer } = $props();
  const { prizes } = $derived(game), got = $derived(gotOf(prizes)), can = $derived(canOf(page.data)), back = $derived(`/games/${game.id}`), art = $derived(picturesOf(game.card, true));
  /** The one that was pressed stays, until another is pressed. What a pointer goes over is only looked at. */
  let picked = $state(untrack(() => page.url.searchParams.get('at'))), near = $state<number>(), busy = $state(false), whole = $state<Page>();
  const at = $derived(prizes.findIndex(({ id }) => id === picked)), says = $derived<Prize | undefined>(prizes[near ?? at]), have = $derived(prizes.filter(({ done }) => done)), open = $derived(prizes.filter(({ done, line }) => !done && line));
  const pick = (id: string) => { picked = id; near = undefined; whole?.top(); };
  async function say(one: Prize) {
    busy = true;
    try { await change(`games/${game.id}/achievements/${one.id}`, { unlocked: !one.done }); } catch (cause) { told.failed(one.name, cause); } finally { busy = false; }
  }
</script>

{#snippet named()}<Button material="glass" icon="arrowLeft" bare label={`Back to ${game.name}`} href={back} /><Text role="title">{`${got} of ${prizes.length} in`}</Text><Cutout text={game.name} art={art[0]} href={back} />{/snippet}
{#snippet row(one: Prize)}<Cell icon={one.done ? 'trophy' : 'key'} label={one.name} line={one.line} value={wonAt(one)} pressed={one.id === picked} onclick={() => pick(one.id)} />{/snippet}

<Page bind:this={whole}>
  <Section title={`${got} of ${prizes.length} in ${game.name}`} says={named} list="whole">
    <Stack>
      {#if art[0]}<Mosaic art={art[0]} pieces={prizes} bind:at={near} onpick={(to) => (picked = prizes[to]!.id)} />{/if}
      <Stack center gap="tight">
        <Text role="title">{says?.name ?? (prizes.length ? 'Every one you get shows a piece' : 'Nothing to get in this one')}</Text>
        {#if prizes.length}<Text quiet>{says ? [says.done ? 'You have it' : 'Not yet', says.line].filter(Boolean).join('. ') : got === prizes.length ? 'You have all of them' : `${prizes.length - got} to go`}</Text>{/if}
        {#if can.use && prizes[at]}<Button icon={prizes[at].done ? 'undo' : 'check'} label={prizes[at].done ? 'I don’t have it' : 'I have it'} {busy} onclick={() => void say(prizes[at]!)} />{/if}
      </Stack>
    </Stack>
  </Section>
  {#if open.length}<Section title="Still to get" list>{#each open as one (one.id)}{@render row(one)}{/each}</Section>{/if}
  {#if have.length}<Section title="You have these" list>{#each have as one (one.id)}{@render row(one)}{/each}</Section>{/if}
</Page>
