<!-- For You from that row on, in one take: `?take=3&many=4`. The row under it is there to see how the two stand together. -->
<script lang="ts">
  import { Card, Frame, Media, Page, Rank, Section, type CardBadge } from '../../coastal';
  import { grey, greyed } from '../../coastal/materials/grey';
  import { one, pick, tallOf, wideOf } from '../row-styles/pool';
  grey.on = true;
  const asked = new URLSearchParams(location.search), take = Number(asked.get('take') ?? 1), many = Number(asked.get('many') ?? 4);
  /** What is nearest comes first. All of it is made up but the titles. How clear each one is follows `clearOf` of the requests page. */
  const states = [{ done: 0.62, clear: 0.7, line: 'About 20 minutes' }, { done: 0.18, clear: 0.52, line: 'About 2 hours' }, { clear: 0.3, line: 'Coast is looking for it' }, { clear: 0, line: 'Waits for a yes' }] as { done?: number; clear: number; line: string }[];
  const coming = ['lanterns', 'zootopia', 'loki', 'avengers-endgame'].slice(0, many).map((id, i) => ({ ...states[i]!, title: one(id, i) }));
  const soon = pick(['visionquest', 'practical-magic-2', 'avatar-seven-havens', 'toy-story-5']).map((title, i) => ({ title, day: [3, 12, 21, 21][i]!, first: i < 3 }));
  const later = pick(['wildwood', 'the-gilded-age', 'encanto', 'silo', 'practical-magic', 'archer', 'coco', 'wonder-woman', 'stardust', 'heartstopper']);
  const percent = (done: number) => `${Math.floor(done * 100)}%`;
  const badges = ({ done }: { done?: number }): CardBadge[] => (done === undefined ? [] : [{ id: 'done', sign: { value: done }, label: percent(done) }]);
  const corners = { 'top-left': ['done'] }, open = () => {};
  type Coming = (typeof coming)[number];
  const said = ({ done, line }: Coming) => (done === undefined ? line : `${percent(done)}, ${line.toLowerCase()}`);
</script>

{#snippet poster(it: Coming, line: string)}<Card name={it.title.name} art={greyed(tallOf(it.title))} caption {line} onclick={open} />{/snippet}
{#snippet released()}{#each soon as { title, day, first } (title.id)}{#snippet card()}<Card name={title.name} art={greyed(tallOf(title))} caption line="2027" onclick={open} />{/snippet}{#if first}<Rank place={day} label="January" art={greyed(wideOf(title))}>{@render card()}</Rank>{:else}{@render card()}{/if}{/each}{/snippet}

{#snippet content()}
  <Page>
    {#if take === 0}
      <Section title="On its way">{#each coming as it (it.title.id)}{@render poster(it, it.done === undefined ? it.line : 'Downloading')}{/each}</Section>
    {:else if take === 1}
      <Section title="On its way">{#each coming as it (it.title.id)}<Card shape="wide" name={it.title.name} art={greyed(wideOf(it.title))} caption line={it.line} badges={badges(it)} {corners} onclick={open} />{/each}</Section>
    {:else if take === 2}
      <Section title="On its way" size="large">{#each coming as it (it.title.id)}<Card shape="wide" size="large" name={it.title.name} logo={it.title.logo ?? undefined} art={greyed(it.title.large ?? wideOf(it.title))} caption="inside" line={it.line} badges={badges(it)} {corners} leads={{ icon: 'info', label: 'Learn more' }} onclick={open} />{/each}</Section>
    {:else if take === 3}
      <Section title="On its way">{#each coming as it (it.title.id)}{#if it.done === undefined}{@render poster(it, it.line)}{:else}<Rank place={Math.floor(it.done * 100)} label="Percent" art={greyed(wideOf(it.title))}>{@render poster(it, it.line)}</Rank>{/if}{/each}</Section>
    {:else if take === 4}
      <Section title="Still to come">
        {#each coming.filter(({ done }) => done !== undefined) as it, i (it.title.id)}{#if i}{@render poster(it, said(it))}{:else}<Rank place={31} label="Today" art={greyed(wideOf(it.title))}>{@render poster(it, said(it))}</Rank>{/if}{/each}
        {@render released()}
        {#each coming.filter(({ done }) => done === undefined) as it (it.title.id)}{@render poster(it, it.line)}{/each}
      </Section>
    {:else}
      <Section title="On its way">{#each coming as it (it.title.id)}<Card name={it.title.name} caption line={said(it)} onclick={open}>{#snippet picture()}<Media name={it.title.name} art={tallOf(it.title)} clear={it.clear} />{/snippet}</Card>{/each}</Section>
    {/if}
    {#if take !== 4}<Section title="Not released yet">{@render released()}</Section>{/if}
    <Section title="Movies for later">{#each later as title (title.id)}<Card name={title.name} art={tallOf(title)} caption line={String(title.year ?? '')} onclick={open} />{/each}</Section>
  </Page>
{/snippet}

<Frame {content} />
