<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Themes, from Morgan to June' } };
</script>
<script lang="ts">
  import { Tug } from '../../index';
  import { june, morgan, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let near = $state<string>();
  const all = ['Ghosts', 'Falling in love', 'Space', 'Old myths', 'Crime', 'Robots'].map((name, i) => ({ id: name, name, art: titles[i % titles.length]!.wide, lean: [0, 0.2, -0.3, 0.55, -0.8, 1][i]! }));
</script>

<Tug left={{ name: morgan.name, art: morgan.face }} right={{ name: june.name, art: june.face }} {all} onpick={() => {}} {...options} bind:near />
