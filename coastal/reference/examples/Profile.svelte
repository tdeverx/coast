<script module lang="ts">
  import type { About } from '../examples';
  const online = { label: 'Online', tone: 'success' };
  export const about: About = { base: { name: 'Morgan', status: online, href: '#' }, more: [{ title: 'line', all: { 'How they are': {}, 'Last here': { status: { label: 'Offline' }, line: 'Here 2 hours ago' } } }] };
</script>
<script lang="ts">
  import { Profile } from '../../index';
  import { morgan } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Profile {...options} art={morgan.face} />
