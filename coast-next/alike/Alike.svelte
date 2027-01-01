<!-- Your friends, the larger the more alike you are. A press opens what is between the two of you. -->
<script lang="ts">
  import { Card, Rank, Section } from '../../coastal';
  import { app } from './app.svelte';
  import { all } from './asks';
</script>

<Section title="Most like you" foot>{#each all as pair (pair.who)}<Rank as="step" size={pair.alike === undefined ? 0.5 : Math.max(0.5, (pair.alike - 40) / 45)}><Card shape="circle" name={pair.who} art={pair.face.art} caption line={pair.alike === undefined ? `Only ${pair.both.length} in common` : `${pair.alike}% alike`} onclick={() => { app.friend = pair.who; app.go('joined'); }} /></Rank>{/each}</Section>
