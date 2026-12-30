<!-- The line in the place of lines that did not load. Pressing it asks for them again. -->
<script lang="ts">
  import { Cell } from 'coastal';
  import { failedOf } from './trouble';
  let { what, line, busy = false, keeps = false, onretry }: {
    /** What did not load, as the start of a sentence: "Your friends". */
    what?: string;
    /** Why, where more is known. */
    line?: string;
    busy?: boolean;
    /** In a menu, which stays open. */
    keeps?: boolean;
    onretry: () => void;
  } = $props();
</script>

<Cell icon="retry" label="Try again" line={line ?? failedOf(what)} {busy} {keeps} onclick={onretry} />
