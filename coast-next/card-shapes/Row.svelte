<!-- The library's places as For You has them, in one of the shapes. -->
<script lang="ts">
  import { Section, World } from '../../coastal';
  import { lists, names, types } from '../core/places';
  import { shaped, type shapes } from './shapes';
  let { shape, name }: { shape: (typeof shapes)[number]; name: string } = $props();
</script>

<div {@attach shaped(shape)}><Section title={name}>
  {#each types as { value, label, many, arts } (value)}<World as="wall" name={label} line={`${many} ${value === 'album' ? 'albums' : label.toLowerCase()}`} {arts} />{/each}
  {#each names as list (list)}{@const { label, all, arts } = lists[list]}<World as="wall" name={label} line={`${all.length} ${label.toLowerCase()}`} {arts} />{/each}
</Section></div>
