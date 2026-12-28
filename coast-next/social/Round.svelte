<!-- What several of them are talking about, one title each: its name cut out of its picture, who is in it, and what they said as they said it. Whatever gives something away waits until you are there. -->
<script lang="ts">
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text, reactions, screen, type ChatLine } from '../../coastal';
  import { face, faces, talks, you } from './feed';
  import type { Does } from './ideas';
  import { wideOf } from './pool';
  import type { Told } from './told.svelte';
  let { talk, does, told }: { talk: (typeof talks)[number]; does: Does; told: Told } = $props();
  let open = $state<string>(), felt = $state.raw<Record<string, string>>({}), wants = $state(false);
  const { title, who, where, lines, hidden, till } = $derived(talk);
  const yours = $derived<ChatLine[]>(told.yours(title.id).map(({ id, says }) => ({ id, text: says ?? '' })));
  const said = $derived<ChatLine[]>([...lines.map(([name, text], i) => ({ id: String(i), text, from: face(name), signs: felt[i] ? [{ sign: felt[i], count: 1, by: [undefined] }] : undefined })), ...(wants ? [{ id: 'hidden', text: 'The clock was in the first episode the whole time.', from: face(who[0]!) }] : []), ...yours]);
</script>

{#snippet says()}<Cutout text={title.name} art={wideOf(title)} onclick={() => does.open(title.id)} /><Heads faces={faces(...who)} />{/snippet}
{#snippet end()}<Text quiet>{where}</Text>{/snippet}
{#snippet words()}
  <Stack>
    <Group down gap="gap">{#each said as line (line.id)}<Bubble {line} {you} reactions={open === line.id ? reactions : undefined} onreact={(sign) => { felt = { ...felt, [line.id]: sign }; open = undefined; }} onclick={() => { if (line.from) open = open === line.id ? undefined : line.id; }} />{/each}</Group>
    <Stack across="wrap"><Button icon="chat" label="Say something" onclick={() => does.say(title)} />{#if hidden}<Button material="none" icon={wants ? 'eye' : 'eyeOff'} label={wants ? 'Shown anyway' : `${hidden} more, ${till}`} pressed={wants} onclick={() => (wants = !wants)} />{/if}</Stack>
  </Stack>
{/snippet}
<!-- On a phone the words would be out of sight beside the picture, so there are only the words, under its name. -->
{#if screen.phone}<Section title={title.name} {says} {end} list>{@render words()}</Section>
{:else}<Section title={title.name} {says} {end} size="large">
  <Card name={title.name} shape="wide" size="large" logo={title.logo ?? undefined} art={title.large ?? wideOf(title)} leads={{ icon: 'info', label: 'Learn more' }} onclick={() => does.open(title.id)} />
  {@render words()}
</Section>{/if}
