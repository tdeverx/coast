<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { look: 'track', shape: 'poster', done: 0.62, name: 'Saltglass' }, range: { done: [0, 1, 0.01] } };
</script>
<script lang="ts">
  import { Look, Media } from '../../index';
  import { morgan, saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { ...rest } = $derived(options), shape = $derived((options.shape as 'poster' | undefined) ?? 'poster');
</script>

<Look {...rest}><Media name="Saltglass" {shape} size={options.small ? 'control' : 'card'} art={(options.shape as string) === 'circle' ? morgan.face : shape === 'poster' ? saltglass.tall : saltglass.wide} /></Look>
