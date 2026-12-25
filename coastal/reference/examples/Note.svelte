<script module lang="ts">
  import type { About } from '../examples';
  import { notes } from '../made-up';
  export const about: About = {
    wide: true, base: { of: 'invite' },
    more: [{ title: 'note', all: Object.fromEntries(Object.keys(notes).map((of) => [of, { of }])) }, { title: 'more', all: { 3: { more: 3 } } }],
  };
</script>
<script lang="ts">
  import { Note, Surface } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { of, ...rest } = $derived(options);
  const note = $derived(notes[of as keyof typeof notes]);
</script>

<Surface size="row" nest><Note {...rest} {note} /></Surface>
