<script module lang="ts">
  import type { About } from '../examples';
  import { film } from '../made-up';
  export const about: About = { wide: true, base: { label: 'A story', at: 1710, length: 6840, chapters: film.chapters, note: '3 of 9 seen', step: 60 } };
</script>
<script lang="ts">
  import { Tracker, clock } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let look = $state(undefined as number | undefined);
  const there = (at: number) => titles[Math.min(titles.length - 1, Math.floor((at / options.length) * titles.length))]!;
</script>

<Tracker {...options} look={look ?? options.look} says={clock} glimpse={(at) => ({ art: there(at).wide, name: there(at).name, line: clock(at) })} onlook={(to) => { if (to !== undefined) look = to; }} />
