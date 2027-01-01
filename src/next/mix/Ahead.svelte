<!-- What comes next in the mix and when, in the pill that holds the controls while it plays. Like on television nobody goes there early. -->
<script lang="ts">
  import { Card, Section } from 'coastal';
  import { shownOf } from '../titles';
  import { time } from '../when';
  import { own } from './own.svelte';
  /** by hand: as many as an evening has */
  const MANY = 8;
</script>

<Section title="Up next">{#each own.times.slice(1, 1 + MANY) as { on, from } (on.key)}{@const title = shownOf(on.item, true)}<Card shape="wide" caption name={title.name} art={title.item?.kind === 'episode' ? title.thumbs : title.wides} line={time(from)} />{/each}</Section>
