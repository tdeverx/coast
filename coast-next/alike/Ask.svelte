<!-- 7. All your friends at once: who is most like you, and who to ask about what. Under each stands what they loved there and you have not seen. -->
<script lang="ts">
  import { Avatar, Card, Cutout, Page, Rank, Section, Text } from '../../coastal';
  import { app } from './app.svelte';
  import Of from './Of.svelte';
  import { pairs, themes, titles, titleOf } from './taste.svelte';
  const all = Object.values(pairs).sort((a, b) => (b.alike ?? 0) - (a.alike ?? 0));
  /** For a theme: whoever gives it the stars you do, and has loved something in it you have not seen. */
  const asks = Object.entries(themes).flatMap(([id, name]) => {
    const own = titles.filter((title) => title.themes.includes(id));
    const best = all.flatMap((pair) => { const both = pair.both.filter((title) => title.themes.includes(id)), fresh = pair.onlyThem.filter((title) => title.themes.includes(id) && title.stars[pair.who]! >= 4); return both.length >= 2 && fresh.length ? [{ pair, fresh, both, apart: both.reduce((sum, { apart }) => sum + apart, 0) / both.length }] : []; }).sort((a, b) => a.apart - b.apart)[0];
    return best && own.length ? [{ id, name, ...best }] : [];
  }).sort((a, b) => a.apart - b.apart);
  const say = (apart: number) => (apart < 0.4 ? 'They think as you do' : apart < 0.9 ? 'Half a star from you' : 'Further from you, still the nearest');
</script>

<Page>
  <Section title="Most like you" foot>{#each all as pair (pair.who)}<Rank as="step" size={pair.alike === undefined ? 0.5 : Math.max(0.5, (pair.alike - 40) / 45)}><Card shape="circle" name={pair.who} art={pair.face.art} caption line={pair.alike === undefined ? `Only ${pair.both.length} in common` : `${pair.alike}% alike`} onclick={() => { app.friend = pair.who; app.go('1'); }} /></Rank>{/each}</Section>
  {#each asks as { id, name, pair, fresh, both, apart } (id)}
    {#snippet says()}<Avatar name={pair.who} art={pair.face.art} /><Text role="title">Ask {pair.who} about</Text><Cutout text={name.toLowerCase()} art={titleOf(both[0]!.id).wide ?? both[0]!.tall} /><Text quiet>{say(apart)}</Text>{/snippet}
    <Section title={`Ask ${pair.who} about ${name.toLowerCase()}`} {says}>
      {#each fresh as title (title.id)}<Of of={title} line={`${pair.who} gave it ${title.stars[pair.who]}, new to you`} />{/each}
      {#each both as title (title.id)}<Of of={title} line={`You ${title.you}, ${pair.who} ${title.them}`} />{/each}
    </Section>
  {/each}
</Page>
