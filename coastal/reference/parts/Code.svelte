<!-- How something is written, with a button that copies it. -->
<script lang="ts">
  import { Button, Stack, Surface, Text } from '../../index';
  let { text }: { text: string } = $props();
  let copied = $state(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); copied = true; setTimeout(() => (copied = false), 2000); } catch { /* Not allowed here. It can still be selected. */ } };
</script>

<Surface size="panel"><Stack across spread><Text as="pre">{text}</Text><Button bare size="small" material="none" icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} onclick={copy} /></Stack></Surface>
