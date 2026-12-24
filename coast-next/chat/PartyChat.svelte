<!-- The chat of the party you are in, over the film or the page. Goes in the player layer. Nothing is sent anywhere: `talk` makes friends answer. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Chat, type Who } from '../../coastal';
  import { people } from '../hub/people';
  import type { Hub } from '../hub/sidebar.svelte';
  import type { Talk } from './talk.svelte';
  let { hub, talk, party, shown = true, above = 0, keys = false, open = $bindable(false) }: {
    hub: Hub;
    talk: Talk;
    /** Which party it is. Another one starts anew, and without one there is no chat. */
    party: string | undefined;
    /** Lets the pill step aside along with the controls of a film. */
    shown?: boolean;
    /** How high what stands under it is, in px. */
    above?: number;
    /** Enter, C and R are for the chat: over a film, with nothing else in front. */
    keys?: boolean;
    /** Someone writes. Hand it to `Whole` as `quiet`. */
    open?: boolean;
  } = $props();
  const you = $derived.by((): Who | undefined => { const me = people.find(({ id }) => id === hub.me); return me && { name: me.name, art: me.face }; });
  $effect(() => { if (!party) return; untrack(() => talk.begin()); return () => { talk.stop(); talk.lines = []; open = false; }; });
</script>

<Chat lines={talk.lines} {you} felt={talk.felt} bind:open at={hub.settings.now['chat-side'] as 'right' | 'left'} aside={hub.open || !!hub.place} {above} {keys} shown={!!party && shown} onsend={talk.send} onreact={talk.react} ongone={talk.gone} />
