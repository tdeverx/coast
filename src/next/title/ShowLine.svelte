<!-- The player's bar for all of a show: every episode of every season on one line, lit up to where someone is. -->
<script lang="ts">
  import { Button, Dock, Tracker } from 'coastal';
  import { episodeAt, partsOf, type One } from './seasons';
  let { name, all, at, look, shown, label, onlook, onplay }: {
    name: string;
    /** Those that count, in order. */
    all: One[];
    /** How far someone is, in episodes. */
    at: number;
    /** Which one is in view. Nothing while that is where they are. */
    look?: number;
    shown: boolean;
    /** What the button does, like go on. */
    label: string;
    /** Hears which one to bring into view. */
    onlook: (at: number) => void;
    /** Left out when there is nothing to play. */
    onplay?: () => void;
  } = $props();
  const now = $derived(look ?? Math.min(all.length - 1, Math.floor(at))), parts = $derived(partsOf(all)), many = $derived(parts.length > 1);
  const turn = (by: number) => (all[now + by] ? () => onlook(now + by) : undefined);
</script>

{#snippet start()}<Button bare icon="play" {label} onclick={onplay} />{/snippet}
<!-- In the middle of an episode, so the line lies on it and not between two. -->
<Dock at="bottom" wide {shown}><Tracker label={name} {at} length={all.length} look={look === undefined ? at : look + 0.5} chapters={parts} what={(to) => episodeAt(all, to, many)} onlook={(to) => { if (to !== undefined) onlook(Math.min(all.length - 1, Math.max(0, Math.floor(to)))); }} onback={turn(-1)} onnext={turn(1)} start={onplay && start} /></Dock>
