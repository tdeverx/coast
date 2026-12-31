<!-- The way back into the new interface, in its own look: a button of its kit. -->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { Apart, Button } from 'coastal/apart';
  // Where it stands beside the navigation at the foot of the screen, there is only room for its icon.
  const narrow = new MediaQuery('max-width: 767px');
  let busy = $state(false);
  /** This page is only classic until it loads again. */
  function go() { busy = true; location.reload(); }
</script>

<Apart><Button bare={narrow.current} {busy} icon="sparkle" label="New Coast" onclick={go} /></Apart>
