<!-- Whether this device says what is new while Coast is closed. Nothing stands here where it can't: an old browser, or a server without an https address. -->
<script lang="ts">
  import { Cell, Cells, Switch } from 'coastal';
  import { push } from '../../push.svelte';
  import Install from './Install.svelte';
  let { who }: { who: string } = $props();
  const line = $derived(push.state === 'blocked' ? 'Your browser blocks it. Allow notifications for Coast in its settings.' : push.failed || undefined);
</script>

{#if push.state}<Cells title="When Coast is closed" message={push.state === 'install' ? undefined : 'Whoever makes your browser only learns that there’s something new, never what.'}>
  {#if push.state === 'install'}<Install line="Then this device can tell you what’s new" />
  {:else}<Cell icon="phone" label="Notifications on this device" {line} long busy={push.busy} disabled={push.state === 'blocked'}><Switch label="Notifications on this device" bind:on={() => push.state === 'on', (on) => void push.set(who, on)} /></Cell>{/if}
</Cells>{/if}
