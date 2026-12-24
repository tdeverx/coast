<script module lang="ts">
  import type { About } from '../examples';
  import { sol } from '../made-up';
  const from = { name: sol.name, art: sol.face };
  export const about: About = {
    base: { line: { id: 'a', text: 'Lights off then', from } }, same: ['connected'],
    more: [{ title: 'line', all: {
      'Yours': { line: { id: 'b', text: 'Here, with snacks' } },
      'Felt by others': { line: { id: 'c', text: 'I knew it', from, signs: [{ sign: '😂', count: 2 }, { sign: '❤️', count: 1 }] } },
      'Long': { line: { id: 'd', text: 'If the dog doesn’t make it I’m leaving this party and never speaking to whoever picked this', from } },
    } }],
  };
</script>
<script lang="ts">
  import { Bubble, Group } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Group><Bubble {...options} onclick={() => {}} /></Group>
