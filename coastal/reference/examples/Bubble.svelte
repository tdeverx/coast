<script module lang="ts">
  import type { About } from '../examples';
  import { reactions } from '../../elements/chat';
  import { june, rowan, sol } from '../made-up';
  const from = { name: sol.name, art: sol.face };
  export const about: About = {
    base: { line: { id: 'a', text: 'Lights off then', from } },
    more: [{ title: 'line', all: {
      'Yours': { line: { id: 'b', text: 'Here, with snacks' } },
      'Felt by others': { line: { id: 'c', text: 'I knew it', from, signs: [{ sign: '😂', count: 2 }, { sign: '❤️', count: 1 }] } },
      'Felt, with who': { line: { id: 'e', text: 'Pause in ten?', from, signs: [{ sign: '👏', count: 2, by: [{ name: june.name, art: june.face }, { name: rowan.name, art: rowan.face }] }] } },
      'Still writing': { line: { id: 'f', text: '', from, writing: true } },
      'Can be deleted': { line: { id: 'g', text: 'Not for everyone', from, removes: true }, reactions },
      'Your comment': { line: { id: 'h', text: 'Here, with snacks', removes: true }, reactions, onreply: () => {}, onedit: () => {} },
      'Long': { line: { id: 'd', text: 'If the dog doesn’t make it I’m leaving this party and never speaking to whoever picked this', from } },
    } }],
  };
</script>
<script lang="ts">
  import { Bubble, Group } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Group><Bubble {...options} onclick={() => {}} onremove={() => {}} /></Group>
