<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    base: { material: 'fill', shape: 'corner', size: 'control', fit: true },
    with: { edge: { material: 'blur', size: 'row', fit: false }, pressed: { press: true, material: 'glass' }, disabled: { press: true, material: 'glass' }, busy: { press: true, material: 'glass' }, danger: { press: true, material: 'glass' }, tinted: { press: true, material: 'glass' }, shape: { material: 'glass' }, size: { material: 'glass' }, nest: { material: 'glass', plate: true } },
    same: ['fit', 'expanded', 'answers', 'pointed', 'interactive', 'connected', 'submit', 'holds'],
    more: [{ title: 'Pressed', all: { Glass: { press: true, material: 'glass' }, Clear: { press: true, material: 'clear' }, Line: { press: true, material: 'line' }, None: { press: true, material: 'none' } } }],
  };
</script>
<script lang="ts">
  import { Icon, Surface, Text } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { press, plate, ...rest } = $derived(options);
  const flip = () => { if (options.pressed !== undefined) change('pressed', !options.pressed); };
</script>

{#snippet it()}<Surface {...rest} onclick={press ? flip : undefined}>{#if plate}<Surface fit><Text>Inside</Text></Surface>{:else if options.shape === 'circle'}<Icon name="star" />{:else}<Text>Surface</Text>{/if}</Surface>{/snippet}
<!-- These two show nothing of themselves on plain black. -->
{#if options.material === 'blur' || options.material === 'clear'}<Plate art={saltglass.wide}>{@render it()}</Plate>{:else}{@render it()}{/if}
