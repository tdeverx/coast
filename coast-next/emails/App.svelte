<!-- Ten looks for the emails Coast sends. One email in all looks, or one look with all its emails: `#4` in the address is the second. -->
<script lang="ts">
  import { Button, Dock, Frame, Page, Section, Segmented, Stack, Text, screen } from '../../coastal';
  import { ideas, type Asked } from './ideas';
  import { letters } from './letters';
  import Mail from './Mail.svelte';

  const files = import.meta.glob('./art/*.jpg', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
  const sky = (name: string, tall = false) => files[`./art/${`${name}${tall ? ' tall' : ''}`.replace(' ', '-')}.jpg`]!;
  const read = () => ideas.find(({ number }) => String(number) === location.hash.slice(1))?.number ?? 0;
  const start = new URLSearchParams(location.search);
  let alone = $state(read()), letter = $state(start.get('email') ?? 'invite'), width = $state(start.get('width') ?? 'phone'), app = $state(start.get('app') ?? 'light');
  const asked = $derived<Omit<Asked, 'letter'>>({ sky, day: app === 'light', phone: width === 'phone' || screen.phone });
  const go = (to: number) => { alone = to; history.replaceState(null, '', to ? `#${to}` : location.pathname + location.search); scrollTo(0, 0); };
  const plain = start.has('plain'), only = $derived(ideas.find(({ number }) => number === alone));
</script>

<svelte:window onhashchange={() => go(read())} />

{#snippet content()}<Page>
  {#if only}
    <Section title={`${only.number}. ${only.name}`} list="whole"><Stack>
      <Text role="read">{only.line}</Text>
      <div class="wall" data-width={asked.phone ? 'phone' : 'mac'}>{#each letters as one (one.id)}<Mail idea={only} asked={{ ...asked, letter: one }} />{/each}</div>
    </Stack></Section>
  {:else}
    <Section title="Coast emails" list="whole">
      <div class="wall" data-width={asked.phone ? 'phone' : 'mac'}>{#each ideas as idea (idea.number)}<Stack>
        <Stack gap="tight"><Text as="h2" role="title">{idea.number}. {idea.name}</Text><Text role="read">{idea.line}</Text></Stack>
        <Mail {idea} asked={{ ...asked, letter: letters.find(({ id }) => id === letter) ?? letters[0]! }} />
        <Stack gap="tight"><Text quiet role="small">Good: {idea.good}.</Text><Text quiet role="small">Less good: {idea.bad}.</Text></Stack>
        {#if !plain}<Stack across><Button icon="mail" label="All seven emails" onclick={() => go(idea.number)} /></Stack>{/if}
      </Stack>{/each}</div>
    </Section>
  {/if}
</Page>{/snippet}
{#snippet toast()}{#if !plain}<Dock at="bottom" wide><Stack gap="nest" center>
  {#if alone}<Segmented label="Look" options={[{ value: '0', label: 'All looks' }, ...ideas.map(({ number }) => ({ value: String(number), label: String(number) }))]} bind:value={() => String(alone), (to) => go(Number(to))} />
  {:else}<Segmented label="Email" options={letters.map(({ id, label }) => ({ value: id, label }))} bind:value={letter} />{/if}
  <Stack across>
    {#if !screen.phone}<Segmented label="Width" options={[{ value: 'phone', label: 'Phone' }, { value: 'mac', label: 'Mac' }]} bind:value={width} />{/if}
    <Segmented label="Mail app" options={[{ value: 'light', label: 'Light mail app' }, { value: 'dark', label: 'Dark mail app' }]} bind:value={app} />
  </Stack>
</Stack></Dock>{/if}{/snippet}

<Frame {content} {toast} />

<style>
  /* by hand: as wide as the emails themselves are */
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 390px), 390px)); gap: var(--space-section); align-items: start; padding-bottom: calc(2 * var(--space-section)); }
  .wall[data-width='mac'] { grid-template-columns: repeat(auto-fill, minmax(min(100%, 720px), 720px)); }
  @media (max-width: 640px) { .wall[data-width] { grid-template-columns: minmax(0, 1fr); } }
</style>
