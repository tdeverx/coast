<!-- The approved pieces, in every state, with the hub beside them. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Hero, Link, Media, Options, Page, Picker, Rating, Section, Segmented, Slider, Stack, Swap, Switch, Text } from '../../coastal';
  import { from } from '../for-you/media';
  import Hub from '../hub/Hub.svelte';
  import Onboarding from './Onboarding.svelte';
  import Preferences from './Preferences.svelte';
  import SignIn from './SignIn.svelte';

  const some = from(3).slice(0, 4), art = some[0];
  let place = $state('watch'), sort = $state('new'), quality = $state('auto'), genre = $state('drama'), tab = $state('#films'), status = $state('online');
  let watched = $state(true), liked = $state(false), saving = $state(false), asked = $state(true), listed = $state(false), said = $state('');
  let next = $state(true), rain = $state(false), volume = $state(60), speed = $state(1), mine = $state(3.5);
  let language = $state('en'), kinds = $state(['film']), timer = $state('off');
  let title = $state('Night Ferry'), mail = $state(''), secret = $state('harbour'), day = $state('2026-12-24'), hour = $state('20:30'), about = $state('');
  const save = () => { saving = true; setTimeout(() => (saving = false), 3000); };
  const none = () => {};
  const known = [{ value: 'en', label: 'English' }, { value: 'nl', label: 'Dutch' }, { value: 'fr', label: 'French' }];
  const rules = $derived([{ label: 'At least 12 letters', met: secret.length >= 12 }, { label: 'A number', met: /\d/.test(secret) }]);
</script>

{#snippet lists()}
  {#each ['Winter evenings', 'With Rowan', 'For the train'] as name (name)}<Cell label={name} pressed={said === name} keeps onclick={() => (said = said === name ? '' : name)} />{/each}
{/snippet}
{#snippet share()}
  <Cell icon="copy" label="Copy the link" onclick={none} />
  <Cell icon="external" label="On TMDB" href="https://www.themoviedb.org" away />
{/snippet}
{#snippet rest()}
  <Cell icon="plus" label="Add to a list" menu={lists} />
  <Cell icon="share" label="Share" menu={share} />
  <Cell icon="moon" label="Rain"><Switch bind:on={rain} /></Cell>
  <Cell icon="info" label="Details" onclick={none} />
  <Cell icon="trash" label="Remove" danger onclick={none} />
{/snippet}
{#snippet sorts()}{#each [['new', 'New'], ['name', 'Name'], ['rating', 'Rating']] as [value, label] (value)}<Cell {label} pressed={sort === value} onclick={() => (sort = value)} />{/each}{/snippet}
{#snippet other()}<Cell label="Another"><Field bind:value={() => (known.some(({ value }) => value === language) ? '' : language), (to) => (language = to)} placeholder="Language" /></Cell>{/snippet}
{#snippet advanced()}
  <Cell label="Speed" value={`${speed}×`}><Slider bind:value={speed} min={0.5} max={2} step={0.25} marks says={(v) => `${v} times`} /></Cell>
  <Cell label="Skip the intro"><Switch on /></Cell>
{/snippet}

{#snippet lead()}
  <Hero titles={[{ id: art.name, name: art.name, art: art.wide }]}>{#snippet actions()}
    <Button size="large" icon="play" label="Play" onclick={none} />
    <Button icon="plus" label="Add to list" pressed={listed} whenOn={{ icon: 'check', label: 'In your list' }} onclick={() => (listed = !listed)} />
    <Button bare icon="heart" label="Like" pressed={liked} onclick={() => (liked = !liked)} />
    <Button bare icon="more" label="More" menu={rest} />
  {/snippet}</Hero>
{/snippet}

{#snippet page()}
  <Page hero={lead}>
    <Section title="Forms" list><SignIn /><Onboarding /><Preferences /></Section>
    <Section title="Segments" list>
      <Segmented label="Place" bind:value={place} options={[{ value: 'watch', label: 'Watch', icon: 'film' }, { value: 'listen', label: 'Listen', icon: 'headphones' }, { value: 'read', label: 'Read', icon: 'book' }]} />
      <Segmented label="Sort by" bind:value={sort} options={[{ value: 'new', label: 'New' }, { value: 'name', label: 'Name' }, { value: 'rating', label: 'Rating' }, { value: 'mine', label: 'Mine', disabled: true }]} />
      <Segmented label="Genre" arrows bind:value={genre} options={['Drama', 'Comedy', 'Thriller', 'Adventure', 'Documentary', 'Animation', 'Romance', 'Mystery'].map((name) => ({ value: name.toLowerCase(), label: name }))} />
      <Segmented label="Your status" bind:value={status} options={[{ value: 'online', label: 'Online', tone: 'success' }, { value: 'open', label: 'Open', tone: 'info' }, { value: 'away', label: 'Away', tone: 'warning' }, { value: 'busy', label: 'Busy', tone: 'danger' }, { value: 'invisible', label: 'Invisible' }]} />
      <Segmented label="Library" value={tab} onchange={(to) => (tab = to)} options={['Films', 'Shows', 'Music'].map((name) => ({ value: `#${name.toLowerCase()}`, label: name, href: `#${name.toLowerCase()}` }))} />
    </Section>
    <Section title="Buttons">
      <Button label="Watched" icon="check" pressed={watched} onclick={() => (watched = !watched)} />
      <Button label="Save" icon="save" busy={saving} whenBusy={{ icon: 'refresh', label: 'Saving' }} onclick={save} />
      <Button label="Remove" icon="trash" danger onclick={none} />
      <Button label="Not yet" disabled onclick={none} />
      <Button tinted label="Continue" icon="play" onclick={none} />
      <Button tinted tone="info" label="Join" icon="friends" onclick={none} />
      <Button tinted tone="success" label="Accept" icon="check" onclick={none} />
      <Button tinted danger label="Leave" icon="close" onclick={none} />
      <Button label="Open TMDB" icon="external" href="https://www.themoviedb.org" />
      <Button label="Clear" icon="sparkle" material="clear" onclick={none} />
      <Button label="Fill" icon="layers" material="fill" onclick={none} />
      <Button size="small" label="Small" icon="star" onclick={none} />
      <Button size="small" material="fill" label="4K" />
      <Button size="small" sign="🎉" label="12" onclick={none} />
    </Section>
    <Section title="Menus">
      <Button label="Choose one" icon="filter" menu={sorts} />
      <Button label="Choose several" icon="list" menu={lists} />
      <Button label="Actions, and one deeper" icon="more" menu={rest} />
    </Section>
    <Section title="Cells" list>
      <Cells label="Playing">
        <Cell icon="autoplay" label="Play the next one"><Switch bind:on={next} /></Cell>
        <Cell icon="volume" label="Volume" value={`${volume}%`}><Slider bind:value={volume} says={(v) => `${v} percent`} /></Cell>
        <Picker icon="moon" label="Sleep timer" bind:value={timer} options={[{ value: 'off', label: 'Off' }, { value: '15', label: '15 minutes' }, { value: '30', label: '30 minutes' }, { value: 'end', label: 'End of the episode' }]} />
        <Picker icon="subtitles" label="Subtitles" bind:value={language} more={other} options={known} />
        <Picker icon="filter" label="Show" bind:value={kinds} empty="Everything" options={[{ value: 'film', label: 'Films' }, { value: 'show', label: 'Shows' }, { value: 'music', label: 'Music' }]} />
        <Cell icon="settings05" label="More settings" details={advanced} />
      </Cells>
      <Cells label="Quality and requests">
        {#each [['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']] as [value, label] (value)}<Cell {label} pressed={quality === value} onclick={() => (quality = value)} />{/each}
        <Cell icon="star" label="Your rating"><Rating bind:value={mine} /></Cell>
        <Swap id={asked ? 'rowan' : undefined} what={asked || undefined}>{#snippet children()}
          <Cell icon="friends" label="Rowan" line="Wants to join">
            <Button bare size="small" material="fill" tinted tone="success" icon="check" label="Let them in" onclick={() => (asked = false)} />
            <Button bare size="small" material="fill" icon="close" label="Not now" onclick={() => (asked = false)} />
          </Cell>
        {/snippet}</Swap>
        <Cell icon="download" label="Download" value={saving ? 'Saving' : undefined} busy={saving} onclick={save} />
        <Cell icon="external" label="On TMDB" href="https://www.themoviedb.org" away />
        <Cell icon="broadcast" label="Play on TV" disabled onclick={none} />
      </Cells>
      <Cells label="Something to fill in">
        <Cell icon="film" label="Title"><Field bind:value={title} required /></Cell>
        <Cell icon="mail" label="Email"><Field kind="email" bind:value={mail} note="Optional" /></Cell>
        <Cell icon="key" label="Password"><Field kind="password" bind:value={secret} {rules} state={rules.every(({ met }) => met) ? 'good' : 'wrong'} message={rules.every(({ met }) => met) ? 'That is a good one' : 'Not strong enough yet'} /></Cell>
        <Cell icon="calendar" label="Date"><Field kind="date" bind:value={day} /></Cell>
        <Cell icon="clock" label="Time"><Field kind="time" bind:value={hour} /></Cell>
        <Cell icon="image" label="Cover"><Field kind="file" accept="image/*" /></Cell>
        <Cell icon="list" label="About"><Field kind="lines" bind:value={about} note="Optional" /></Cell>
        <Cell icon="link" label="Invite"><Field readonly value="coast.example/i/4F7K" /></Cell>
      </Cells>
    </Section>
    <Section title="Right click or hold" href="#all">
      {#each some as film (film.name)}<Options label={film.name} menu={rest}><Media art={film.tall} name={film.name} /></Options>{/each}
      <Link role="small" label="All of them" href="#all" />
    </Section>
  </Page>
{/snippet}

<Hub {page} />
