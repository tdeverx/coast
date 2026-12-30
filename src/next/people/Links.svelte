<!-- The links of new invites, to hand over. Coast keeps none of them, so they are only shown this once. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  let { links, onclose }: { /** Shows as soon as there is one. */ links: string[]; /** They are out of sight, and gone. */ onclose: () => void } = $props();
  let copied = $state(false), away = $state(false);
  const many = $derived(links.length > 1);
  const copy = async () => { try { await navigator.clipboard.writeText(links.join('\n')); copied = true; } catch { /* Each one can still be copied by hand. */ } };
  const gone = () => { copied = away = false; onclose(); };
</script>

<Dialog bind:open={() => !!links.length && !away, (open) => { away = !open; }} title={many ? `${links.length} links` : 'The link'} message={many ? 'You only see them now.' : 'You only see it now.'} onclose={gone}>
  <Cells material="fill">{#each links as link, i (link)}<Cell icon="link" label={many ? `Link ${i + 1}` : 'Link'}><Field readonly value={link} /></Cell>{/each}</Cells>
  {#snippet actions()}<Button label="Done" onclick={() => (away = true)} /><Button tinted icon="copy" label={many ? 'Copy all' : 'Copy link'} whenOn={{ icon: 'check', label: 'Copied' }} pressed={copied} onclick={copy} />{/snippet}
</Dialog>
