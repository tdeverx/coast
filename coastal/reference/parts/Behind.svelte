<!-- A page to stand behind a piece that places itself on a screen. -->
<script lang="ts">
  import { Hero, Card, Page, Section } from '../../index';
  import { saltglass, titles } from '../made-up';
</script>

{#snippet hero()}<Hero titles={[{ id: saltglass.id, name: saltglass.name, art: saltglass.wide }]} />{/snippet}
<Page {hero}>
  <Section title="Carry on">{#each titles as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>
  <Section title="New to you">{#each titles.toReversed() as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section>
</Page>
