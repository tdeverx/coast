<script lang="ts">
  import { noteShareDisclosure } from './client';
  import { visibleSurface } from './client-visibility';

  let { period }: { period: string } = $props();
  let notice: HTMLParagraphElement;

  $effect(() => {
    const currentPeriod = period;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const observer = new IntersectionObserver(check);
    function check() {
      if (!visibleSurface(notice)) return;
      noteShareDisclosure(currentPeriod);
      observer.disconnect();
      controller.abort();
    }
    observer.observe(notice);
    document.addEventListener('visibilitychange', check, options);
    document.addEventListener('toggle', check, { ...options, capture: true });
    return () => {
      observer.disconnect();
      controller.abort();
      noteShareDisclosure(null);
    };
  });
</script>

<p class="muted" bind:this={notice}>This server’s administrators can see when a guest opens this invitation and starts playing or reading.</p>
