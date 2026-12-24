<!-- The universe as Coast's own hero. Its picture is the universe's, so the page keeps one mood however far you are. -->
<script lang="ts">
  import Stand from '../../../system/hero/Stand.svelte'; import { find, useVerse, wide } from '../verse.svelte'; let { phone }: { phone: boolean } = $props(); const v = useVerse(), u = v.u, verb = $derived(v.verb(v.here));
</script>
<Stand hero={{ id: u.id, title: u.name, art: wide(find(u, u.star)), tint: '#' + find(u, u.star).colours[1], facts: [`${v.walk.length} titles`, `${v.done(v.walk)} seen`], story: u.story, line: { state: 'none' }, primary: { text: `${verb.text} ${v.here.name}`, icon: verb.icon }, actions: [{ icon: 'info', label: 'Details' }, { icon: 'bookmark', label: 'Save for later' }] }} {phone} onprimary={() => v.play(v.here)} onaction={l => { if (l === 'Details') v.look(v.here); }} />
