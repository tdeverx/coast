<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Saltglass', line: 'Two episodes left' }, more: [{ title: 'by', all: { 'With their page': { under: true, page: true }, Without: { under: true, page: false } } }] };
</script>
<script lang="ts">
  import { Named } from '../../index';
  import { june } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { page, ...rest } = $derived(options);
  const by = $derived(page === undefined ? undefined : { name: june.name, art: june.face, did: 'Watched at 20:14', ...(page && { href: '#named' }) });
</script>

<Named name="Saltglass" {...rest} {by} />
