<!-- The player's bar for a movie someone is in the middle of: lit up to where they stopped. Along it is every scene, and those still ahead keep to themselves. -->
<script lang="ts">
  import { Button, Dock, Tracker } from 'coastal';
  import { placeAt, sceneAt, type Scene } from './scenes';
  let { name, scenes, here, length, look = $bindable(), shown, onplay }: {
    name: string; scenes: Scene[];
    /** Where someone stopped, in seconds. */
    here: number; length: number;
    /** Where they look now. Nothing while that is where they stopped. */
    look?: number;
    shown: boolean;
    /** Left out for someone who may not play it. */
    onplay?: () => void;
  } = $props();
  const at = $derived(look ?? here), own = $derived(sceneAt(scenes, here)), which = $derived(look === undefined ? own : sceneAt(scenes, look));
  /** by hand: nearer than this on the line is the place itself */
  const near = $derived(length / 200);
  const go = (to: number) => { look = Math.abs(to - here) < near ? undefined : Math.round(to); };
  const turn = (by: number) => { const to = scenes[which + by]; return to && (() => (which + by === own ? (look = undefined) : (look = Math.ceil(to.at)))); };
</script>

{#snippet start()}<Button bare icon="play" label="Resume" onclick={onplay} />{/snippet}
<Dock at="bottom" wide {shown}><Tracker label={name} at={here} {length} look={at} chapters={scenes.map(({ at }, i) => ({ at, title: `Scene ${i + 1}` }))} step={60} what={(to) => placeAt(name, scenes, to, here, length)} onlook={(to) => { if (to !== undefined) go(to); }} onback={turn(-1)} onnext={turn(1)} start={onplay && start} /></Dock>
