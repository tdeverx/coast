<!-- The row as For You has it, and as a profile has it. What you do in one menu shows in both. -->
<script lang="ts">
  import { Frame, Page } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import Progress from './Progress.svelte';
  const titles = from(0), rate = new URLSearchParams(location.search).has('fps');
</script>

{#snippet content()}<Page><Progress {titles} /><Progress {titles} profile /></Page>{/snippet}
<Frame {content} />
{#if rate}<FrameRate />{/if}
