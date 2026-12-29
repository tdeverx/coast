<!--
  One of the awards on the shared canvas, with everything it can be set to for the side of the app. It has weight, and light and sparkle of its own.
  Someone can be given it: it takes the whole screen, and then flies back to where it stands. For that it hands `onwhole` what goes on the stage of the app.
-->
<script module lang="ts">
  import { startGround, type Ground } from 'coastal/studio';
  /** What it stands on, the next time too. */
  let ground = $state.raw<Ground>(startGround);
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Dock, Stack, Stage, Text, screen } from 'coastal';
  import { Stand, Studio, type Beside } from 'coastal/studio';
  import { live, type AwardView } from '../../../renderers/awards/index.js';
  import AwardStage from '#lib/awards/AwardStage.svelte';
  import { cropped } from './artwork';
  import AwardOptions from './AwardOptions.svelte';
  import type { Lab } from './lab.svelte';
  let { lab, set, open, onset, onbeside, onclose, onwhole, onflat }: {
    lab: Lab;
    /** Someone wants its options. */
    set: boolean;
    /** The side is open. */
    open: boolean;
    /** Its options go for the reveal, and come back after. */
    onset: (set: boolean) => void;
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
    /** Hears what goes on the stage, and `undefined` once it is back. */
    onwhole: (stage: Snippet | undefined) => void;
    /** Hears whether it stands on nothing but the page or its dots, which then go on under the side. */
    onflat?: (flat: boolean) => void;
  } = $props();
  const small = $derived(screen.narrow), art = $derived(lab.artwork.wide);
  // Without a picture of its own there is still something for the glass to stand on.
  const stood = $derived<Ground>(ground.on === 'art' && !art ? { ...ground, on: 'dots' } : ground);
  $effect(() => onflat?.(stood.on === 'dots' || stood.on === 'none'));

  let stage = $state<ReturnType<typeof AwardStage>>(), stand = $state<ReturnType<typeof Stand>>(), view = $state.raw<AwardView>();
  $effect(() => view?.live?.setLook(lab.look));
  /** From the page into the side, the next one may be there before the last has gone. */
  const seen = (now?: AwardView) => { if (now) view = now; };
  // Turned over by hand.
  $effect(() => { if (view?.live) view.live.onside = (at) => { if (lab.side) lab.sides[lab.form] = at ? 'back' : 'front'; }; });

  /** Being given an award. */
  let given = $state<'coming' | 'held' | 'leaving'>(), again = false, home: (() => void) | undefined;
  function reveal() {
    if (given || !lab.design) return;
    again = set && open && !small;
    // On a phone it stands in the side, so it has to be on the page first.
    if (set && open && small) view = undefined;
    onset(false);
    given = 'coming';
  }
  const draw = (node: HTMLElement) => untrack(() => {
    if (!stand || !view?.live) { given = undefined; return; }
    home = stand.lend(node);
    view.live.arrive(cropped(lab.design!.scene), () => (given = 'held'));
    return () => { home?.(); home = undefined; view?.live?.stay(); };
  });
  function away() {
    if (given !== 'held' || !view?.live?.leave(() => stand!.where(), () => (given = undefined))) return;
    given = 'leaving';
    if (again) onset(true);
  }
  const up = $derived(!!given && !!view);
  $effect(() => { onwhole(up ? whole : undefined); });
  $effect(() => () => untrack(() => onwhole(undefined)));
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && given && !event.defaultPrevented) { event.preventDefault(); away(); } };
</script>

<svelte:window {onkeydown} />

{#snippet options()}<AwardOptions {lab} bind:ground onreset={() => stage?.reset()} onflip={() => stage?.flip()} onreveal={reveal} onburst={() => view?.live?.burst()} />{/snippet}
{#snippet whole()}
  <Stage open={given !== 'leaving'} label={`${lab.award.name}, drag to turn it`} {draw}>
    <Dock at="bottom" shown={given === 'held'}>
      <Stack>
        <Stack gap="tight" center><Text as="h1" role="title">{lab.form === 'coin' ? lab.inscription.achievement : lab.award.name}</Text><Text quiet>{lab.design?.title}</Text></Stack>
        <Button wide label="Put it away" onclick={away} />
      </Stack>
    </Dock>
  </Stage>
{/snippet}

<Studio full fill id="award" title={lab.award.name} {art} ground={stood} open={set && open} {onbeside} {onclose} options={set ? options : undefined}>
  {#snippet children(within)}<Stand bind:this={stand} small={within} dots={stood.on === 'dots'} aside={set && open && !small}>
    <AwardStage bind:this={stage} form={lab.form} design={lab.design} inscription={lab.inscription} moving={lab.moving} side={lab.side} retry={lab.retry} extend={live} onready={seen} bind:maps={lab.maps} bind:processing={lab.processing} />
  </Stand>{/snippet}
</Studio>
