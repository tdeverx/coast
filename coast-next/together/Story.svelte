<!-- For looking at the concept: the way through it, in the order it happens to someone. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch, Text } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { finished } from './data';
  import { social } from './hooks';
  import { useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  const at = (page: string, id?: string) => core.at.page === page && core.at.id === id;
</script>

<Stack gap="nest"><Text role="title">Friends, from start to end</Text>
  <Cells>
    <Cell icon="friends" label="1. Friends" long line="Beside For You and Upcoming. What was said, who is on, what was sent to you" pressed={at('friends')} onclick={() => core.go({ page: 'friends' })} />
    <Cell icon="chat" label="2. Say something" long line="Coast knows where you are, so it knows who can read it" onclick={() => social.say(finished)} />
    <Cell icon="tv" label="3. A show’s page" long line="The same words, at the episode they were said at" pressed={at('title', finished.id)} onclick={() => core.go({ page: 'title', id: finished.id })} />
    <Cell icon="user" label="4. A friend" long line="Everything of Mira on one page, her words first" pressed={at('profile', 'Mira')} onclick={() => core.go({ page: 'profile', id: 'Mira' })} />
    <Cell icon="user" label="5. You" long line="The same page, as your friends see it" pressed={at('profile', undefined)} onclick={() => core.go({ page: 'profile' })} />
    <Cell icon="eyeOff" label="6. Someone who shares nothing" long line="Only their name, and a way to ask" pressed={at('profile', 'Elio')} onclick={() => core.go({ page: 'profile', id: 'Elio' })} />
  </Cells>
  <Cells><Cell icon="check" label="You just finished an episode" long line="Friends asks what you thought, once"><Switch label="You just finished an episode" bind:on={company.asks} /></Cell></Cells>
</Stack>
