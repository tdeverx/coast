<script lang="ts">
  import MediaCard from '#lib/ui/components/MediaCard.svelte';

  let { name, image, caption }: { name: string; image?: string | null; caption?: string } = $props();
</script>

<div class="profile-portrait">
  <div class="portrait-artwork">
    <MediaCard item={{ id: 'portrait', kind: 'person', title: name, poster: image ?? null, href: null }} shape="circle"
      personalise={false} metric="none" showCaption={false} showArtworkMenu={false} showPrimaryAction={false} />
  </div>
  {#if caption}<span class="muted">{caption}</span>{/if}
</div>

<style>
  .profile-portrait { display: grid; justify-items: center; gap: var(--auth-action-gap); padding-block: var(--auth-gap); }
  .portrait-artwork { inline-size: min(100%, calc(4 * var(--gutter))); }
</style>
