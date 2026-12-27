<!-- Who you are: your picture, what you are called and where, and who lives with you. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Dialog, Field, Stack, Switch, Swap } from '../../../coastal';
  import { people as faces } from '../../hub/people';
  import type { Settings } from '../list.svelte';
  import Invites from './Invites.svelte';
  import Lines from '../Lines.svelte';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { me, mine, running, settings, managed, onsees, onopen }: {
    me: string; mine: Mine; running: Running; settings: Settings; managed: boolean;
    /** To who sees any of this. */
    onsees: () => void;
    onopen: (id: string) => void;
  } = $props();
  const face = $derived(faces.find(({ id }) => id === me)!), about = $derived(mine.about[me] ?? {}), someone = $derived(running.people.one(me));
  const name = $derived(about.name ?? face.name), write = (what: Mine['about'][string]) => mine.write(me, what);
  /** The profiles in your home, which have no account of their own. */
  const home = $derived(running.people.all.filter(({ home }) => home?.of === someone?.name));
  const picture = () => onopen('picture');
  let open = $state(false), other = $state('');
  const sees = $derived({ public: 'Everyone', friends: 'Friends', private: 'Only you' }[settings.now.audience as string]);
</script>

{#snippet lock()}
  <Cell icon="shield" label="Ask for a PIN"><Switch bind:on={() => !!about.pin, (pin) => write({ pin })} /></Cell>
  <Swap id={about.pin ? 'pin' : undefined} what={about.pin || undefined}>{#snippet children()}<Cell icon="key" label="PIN"><Field kind="password" pattern="[0-9]{4}" length={4} autocomplete="off" placeholder="Set" /></Cell>{/snippet}</Swap>
{/snippet}

<Stack>
  <Card size="alone" shape="circle" {name} art={about.face ?? face.face} action={{ icon: 'image', label: 'Change the picture', onclick: picture }} onclick={picture} />
  <Cells label="You">
    <Cell icon="user" label="Name"><Field required length={60} value={name} ondone={(name) => name.trim() && write({ name })} /></Cell>
    {#if !managed}
      <Cell icon="atSign" label="Username"><Field required value={about.username ?? me} ondone={(username) => username.trim() && write({ username })} /></Cell>
      <Cell icon="chat" label="About"><Field kind="lines" length={160} placeholder="A few words" value={about.bio ?? ''} ondone={(bio) => write({ bio: bio.trim() })} /></Cell>
      <Cell icon="eye" label="Who sees you" value={sees} opens onclick={onsees} />
    {/if}
  </Cells>
  {#if managed}<Cells title="Who’s watching">{@render lock()}</Cells>
  {:else}<Lines of="watching" {settings} first={watching} />
    <Cells title="Your home">
      {#each home as one (one.id)}<Cell art={mine.about[one.id]?.face ?? one.face} label={one.name} opens onclick={() => onopen(one.id)} />{/each}
      <Cell icon="plus" label="Add someone" menu={add} />
    </Cells>
    <Invites {mine} {running} />{/if}
</Stack>

{#snippet watching()}
  <Cell icon="smile" label="Nickname"><Field length={30} autocomplete="nickname" placeholder={name} value={about.nickname ?? ''} ondone={(nickname) => write({ nickname: nickname.trim() })} /></Cell>
  {@render lock()}
{/snippet}
{#snippet add()}
  <Cell icon="user" label="A new profile" line="Without an account" onclick={() => onopen('new')} />
  <Cell icon="link" label="Someone with an account" onclick={() => { other = ''; open = true; }} />
{/snippet}

<Dialog bind:open title="Add someone with an account" message="They keep their account and join your home." onsend={() => { if (other.trim()) open = false; }}>
  <Cells material="fill"><Cell icon="user" label="Username"><Field required bind:value={other} /></Cell></Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Add" disabled={!other.trim()} />{/snippet}
</Dialog>
