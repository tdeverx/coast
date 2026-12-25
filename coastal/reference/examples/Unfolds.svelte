<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Card, Frame, Hero, Page, Section, Unfolds } from '../../index';
  import { titles } from '../made-up';
  let open = $state.raw<(typeof titles)[number]>();
</script>

{#snippet row()}<Section title="New to you">{#each titles as title (title.id)}<Card art={title.tall} name={title.name} onclick={() => (open = open === title ? undefined : title)} />{/each}</Section>{/snippet}
{#snippet content()}<Page>
  <Unfolds id={open?.id} what={open} {row}>{#snippet children(title, here)}<Hero place="across" titles={[{ id: title.id, name: title.name, art: title.wide }]} covered={!here} />{/snippet}</Unfolds>
  <Section title="Carry on">{#each titles as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section>
</Page>{/snippet}
<Frame {content} />
