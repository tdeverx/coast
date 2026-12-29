<!-- Crafting: what you watch leaves ingredients, and a pot turns them into something. All of it is done by hand, and nobody knows what it is until the cork is out. -->
<script lang="ts">
  import { Button, Dock, Frame, Stack, Stage, Swap, Text } from '../../coastal';
  import { Play } from './play.svelte';
  import { least } from './rules';
  import { Kettle } from './scene/kettle';
  import { endSound, hush, wakeSound } from './sounds';

  const play = new Play(), helps = { pick: 'Pick for me', shake: 'Shake it for me', throw: 'Throw them in for me', stir: 'Stir it for me', pour: 'Pour it for me', cork: 'Pull it for me' } as const;
  let scene = $state.raw<Kettle>(), rests = $state(0), muted = $state(false);
  function draw(node: HTMLElement) {
    let gone = false, made: Kettle | undefined;
    void Kettle.make(node).then((one) => { if (gone) return one.stop(); made = scene = one; one.onrest = () => { rests++; }; play.start(one); });
    return () => { gone = true; made?.stop(); endSound(); };
  }
  const found = $derived({ rare: play.shelf.filter(({ grade }) => grade === 'rare').length, cursed: play.shelf.filter(({ grade }) => grade === 'cursed').length });
</script>

<svelte:window onresize={() => scene?.fit()} onpointerdown={wakeSound} onkeydown={wakeSound} />

{#snippet stage()}<Stage {draw} {rests} label="A copper pot on a table, and what you throw in it" />{/snippet}
{#snippet bar()}
  <Dock at="top">
    {#snippet start()}{#if play.shelf.length}<Text quiet counts>{play.shelf.length} {play.shelf.length === 1 ? 'bottle' : 'bottles'}{found.rare ? `, ${found.rare} rare` : ''}{found.cursed ? `, ${found.cursed} cursed` : ''}</Text>{/if}{/snippet}
    {#snippet end()}<Button bare icon={muted ? 'muted' : 'volume'} label={muted ? 'Sound on' : 'Sound off'} onclick={() => { muted = !muted; hush(muted); }} />{/snippet}
  </Dock>
  <Dock at="bottom" wide>
    <Stack center>
      <Swap id={play.words?.id} what={play.words} said>{#snippet children(words)}
        <Stack gap="nest" center>{#if words.about}<Text quiet>{words.about}</Text>{/if}<Text as="h1" role={play.step === 'look' ? 'hero' : 'title'}>{words.name}</Text>{#if words.says}<Text as="p" role="read">{words.says}</Text>{/if}</Stack>
      {/snippet}</Swap>
      <Stack across="wrap" center>
        {#if play.step === 'look'}<Button tinted label="Keep it" onclick={() => play.keep()} />
        {:else if play.step === 'stir' && play.turns >= least}<Button tinted label="Pour it" onclick={() => play.pour()} /><Button label="Stir on" onclick={() => play.help()} />
        {:else if play.step !== 'wait' && play.step !== 'pop'}<Button material="none" label={helps[play.step]} onclick={() => play.help()} />{/if}
      </Stack>
    </Stack>
  </Dock>
{/snippet}

<Frame {stage} {bar} />
