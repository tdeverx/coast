<script module lang="ts">
  import type { About as Shows } from '../examples';
  export const about: Shows = {
    base: { icon: 'calendar', label: 'Released', value: '4 October 2024' },
    more: [{ title: 'value', all: { Short: { icon: 'hd', label: 'Your copy', value: '4K' }, 'A long word': { icon: 'layers', label: 'Genre', value: 'Documentary' }, 'Leads somewhere': { icon: 'film', label: 'Studio', value: 'Low Tide', href: '#FactTile' } } }],
  };
</script>
<script lang="ts">
  import { FactTile } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<FactTile {...options} />
