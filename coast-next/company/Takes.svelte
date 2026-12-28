<!-- For looking at the concept: the four ways, and where each has its friends and its profiles. -->
<script lang="ts">
  import { Cell, Cells, Stack, Text } from '../../coastal';
  import { useCore, type Take } from '../core/core.svelte';
  import { YOU } from './data';
  const core = useCore();
  const all: { take: Take; name: string; line: string }[] = [
    { take: 1, name: 'Home for friends', line: 'Friends beside For You, a profile is their For You' }, { take: 2, name: 'A row each', line: 'Every friend is a row, their profile is all of it' },
    { take: 3, name: 'Back in time', line: 'By day for everyone, by year for one person' }, { take: 4, name: 'No social page', line: 'Friends show up where you are, a profile is you two' },
  ];
  const places = $derived([{ name: core.take === 4 ? 'For You, with friends in it' : 'Friends', icon: 'friends' as const, page: core.take === 4 ? 'for-you' as const : 'friends' as const, id: undefined }, { name: 'Mira’s profile', icon: 'user' as const, page: 'profile' as const, id: 'Mira' }, { name: 'Your profile', icon: 'user' as const, page: 'profile' as const, id: YOU }]);
</script>

<Stack gap="nest"><Text role="title">Four ways</Text><Cells>{#each all as { take, name, line } (take)}<Cell label={`${take}. ${name}`} long {line} pressed={core.take === take} onclick={() => core.takeTo(take)} />{/each}</Cells></Stack>
<Stack gap="nest"><Text role="title">Look at</Text><Cells>{#each places as { name, icon, page, id } (name)}<Cell {icon} label={name} pressed={core.at.page === page && core.at.id === id} onclick={() => core.go({ page, id })} />{/each}</Cells></Stack>
