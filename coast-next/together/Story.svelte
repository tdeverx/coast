<!-- For looking at the concept: the way through it, in the order it happens to someone. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch, Text } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { finished, reviews, unsaid } from './data';
  import { useCompany } from './state.svelte';
  const core = useCore(), company = useCompany();
  const at = (page: string, id?: string) => core.at.page === page && core.at.id === id;
</script>

<Stack gap="nest"><Text role="title">Friends, from start to end</Text>
  <Cells>
    <Cell icon="friends" label="1. Friends" long line="No top. What is going on, what you could do about it, and on and on" pressed={at('friends')} onclick={() => core.go({ page: 'friends' })} />
    <Cell icon="chat" label="2. A comment" long line="Said at your place in it, in the one chat" onclick={() => company.comment(finished)} />
    <Cell icon="star" label="3. A review" long line="Stars and words about all of it, apart from comments" onclick={() => company.review(unsaid)} />
    <Cell icon="send" label="4. An answer" long line="Press anything someone said or thought" onclick={() => company.answerTo(reviews[0]!)} />
    <Cell icon="tv" label="5. A show’s page" long line="Comments at their episode, reviews under them" pressed={at('title', finished.id)} onclick={() => core.go({ page: 'title', id: finished.id })} />
    <Cell icon="user" label="6. A friend" long line="A top that stays, then everything of Mira" pressed={at('profile', 'Mira')} onclick={() => core.go({ page: 'profile', id: 'Mira' })} />
    <Cell icon="settings" label="7. Your top" long line="Pick what stands behind your name and what it says" onclick={() => { core.go({ page: 'profile' }); company.editing = true; }} />
    <Cell icon="eyeOff" label="8. Someone who shares nothing" long line="Only their name, and a way to ask" pressed={at('profile', 'Elio')} onclick={() => core.go({ page: 'profile', id: 'Elio' })} />
  </Cells>
  <Cells><Cell icon="check" label="You just finished an episode" long line="Friends asks what you thought, once"><Switch label="You just finished an episode" bind:on={company.asks} /></Cell></Cells>
</Stack>
