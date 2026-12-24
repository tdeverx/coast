<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'Carry on', href: '#link' }, more: [{ title: 'icon', all: { 'With one': { icon: 'film' } } }] };
</script>
<script lang="ts">
  import { Link } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Link {...options} />
