<!-- A page to stand behind a piece that places itself on a screen. -->
<script lang="ts">
  import { Hero, Media, Page, Section, Text } from '../../index';
  import { saltglass, titles } from '../made-up';
</script>

{#snippet hero()}<Hero art={saltglass.wide}><Text as="h1" role="hero">{saltglass.name}</Text></Hero>{/snippet}
<Page {hero}>
  <Section title="Carry on">{#each titles as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
  <Section title="New to you">{#each titles.toReversed() as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
</Page>
