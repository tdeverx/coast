<script module lang="ts">
  import type { About } from '../examples';
  const status = { online: { label: 'Online', tone: 'success' }, busy: { label: 'Busy', tone: 'danger' }, offline: { label: 'Offline' } };
  export const about: About = { base: { name: 'Morgan' }, more: [{ title: 'status', all: { online: { status: status.online }, busy: { status: status.busy }, offline: { status: status.offline } } }, { title: 'pinned', all: { pinned: { pinned: true, status: status.online } } }, { title: 'onclick', all: { Pressed: { onclick: () => {}, status: status.online } } }, { title: 'art', all: { 'Without one': { bare: true } } }] };
</script>
<script lang="ts">
  import { Avatar } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { morgan } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { bare, ...rest } = $derived(options), art = $derived(bare ? undefined : morgan.face);
</script>

{#if options.size === 'fill'}<Plate shape="square"><Avatar {...rest} {art} /></Plate>{:else}<Avatar {...rest} {art} />{/if}
