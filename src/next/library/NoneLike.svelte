<!-- What someone set leaves nothing: it says so, and brings all of it back. -->
<script lang="ts">
  import { Button, Empty } from 'coastal';
  let { all = 'Show everything', onclear }: { all?: string; onclear: () => void } = $props();
</script>

<Empty caption sky="clear" title="Nothing like that" line="Take one of them off and there is more."><Button material="clear" label={all} onclick={onclear} /></Empty>
