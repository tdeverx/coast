<!-- A page of the menu that has nothing on it yet. -->
<script lang="ts">
  import { Button, Hero } from 'coastal';
  let { id, name, story }: { id: string; name: string; story: string } = $props();
</script>

<Hero full titles={[{ id: `none-${id}`, name, story, sky: 'clear' }]}>{#snippet actions()}<Button material="clear" icon="home" label="For You" href="/for-you" />{/snippet}</Hero>
