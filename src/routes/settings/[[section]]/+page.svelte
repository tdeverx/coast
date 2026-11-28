<script lang="ts">
  import ClassicSettings from '#lib/settings/ClassicSettings.svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<ClassicSettings {data} />
