<!-- A few plain lines, for something that needs something in it. -->
<script lang="ts">
  import { Cell, Cells } from '../../index';
  let { material }: { material?: 'glass' | 'fill' } = $props();
</script>

<Cells label="Lines" {material}><Cell icon="bookmark" label="Your list" value="12" /><Cell icon="history" label="Watched" value="86" /><Cell icon="star" label="Rated" value="41" /></Cells>
