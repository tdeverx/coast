<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { title: 'No lists yet', line: 'Make one for a mood, a night or a person.', sky: 'clear' }, more: [{ title: 'sky', all: { 'Without one': { sky: undefined, icon: 'list' } } }] };
</script>
<script lang="ts">
  import { Button, Empty } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Empty {...options}><Button material={options.sky ? 'clear' : 'fill'} icon="plus" label="New list" onclick={() => {}} /></Empty>
