<!--
  The one way in to writing something, wherever that is: under comments, in a review, in a note that asks what you thought, and in the sidebar where it is written. It is the chat's own line, made of the same pieces: the glass pill, what it is for in it, and the button for a reaction nested at its end, which sends once something is written.
  On a page a press opens the sidebar on what it is for. In the sidebar it is the line itself. The reactions come up in its place, like in the chat.
-->
<script lang="ts">
  import { Button, Field, Icon, Stack, Surface, Swap, Text, reactions } from '../../coastal';
  let { hint, onwrite, onsend, onreact }: { /** What it is for, like the chat's empty line says. */ hint: string; /** On a page: opens where it is written. */ onwrite?: () => void; /** In the sidebar: it is written right here. */ onsend?: (text: string) => void; /** Without it there is nothing here to feel something about, only to write. */ onreact?: (sign: string) => void } = $props();
  let picking = $state(false), text = $state('');
  const sends = $derived(!!onsend && !!text.trim());
  const form = $derived(picking ? 'pick' : onsend ? 'write' : 'rest'), end = $derived(sends ? 'send' : !onreact ? 'none' : picking ? 'write' : 'react');
  const send = () => { if (!sends) return; onsend!(text.trim()); text = ''; };
</script>

<Stack onsend={send}>
  <Surface material="glass" size="panel" shape="pill" nest holds fit={!onsend} interactive={!onsend} label={hint} onclick={onsend ? undefined : () => { if (!picking) onwrite?.(); }}>
    <Stack across gap="nest" spread>
      <Swap id={form} what={form} fit>{#snippet children(form)}
        {#if form === 'pick'}<Stack across>{#each reactions as { sign, label } (sign)}<Button bare material="none" {sign} {label} onclick={() => { onreact?.(sign); picking = false; }} />{/each}</Stack>{/if}
        {#if form === 'write'}<Field bind:value={text} placeholder={hint} name="words" first />{/if}
        {#if form === 'rest'}<Stack across gap="nest"><Icon name="chat" /><Text quiet lines={1}>{hint}</Text></Stack>{/if}
      {/snippet}</Swap>
      <Swap id={end} what={end} fit>{#snippet children(end)}
        {#if end === 'send'}<Button bare submit tinted tone="success" icon="send" label="Send" />{/if}
        {#if end === 'write'}<Button bare icon="chat" label="Write" onclick={() => { picking = false; }} />{/if}
        {#if end === 'react'}<Button bare icon="smile" label="React" onclick={() => { picking = true; }} />{/if}
      {/snippet}</Swap>
    </Stack>
  </Surface>
</Stack>
