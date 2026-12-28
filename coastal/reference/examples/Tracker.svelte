<script module lang="ts">
  import type { About } from '../examples';
  import { film } from '../made-up';
  export const about: About = { wide: true, base: { label: 'A story', at: 1710, length: 6840, chapters: film.chapters, step: 60 } };
</script>
<script lang="ts">
  import { Button, Tracker, clock } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let look = $state(undefined as number | undefined);
  const there = (at: number) => titles[Math.min(titles.length - 1, Math.floor((at / options.length) * titles.length))]!;
</script>

{#snippet start()}<Button bare icon="play" label="Play on" />{/snippet}
<Tracker {...options} look={look ?? options.look} what={(at) => ({ id: there(at).id, name: there(at).name, art: there(at).wide, at: clock(at), rest: `−${clock(options.length - at)}` })} onlook={(to) => { if (to !== undefined) look = to; }} {start} />
