<script lang="ts">
  import {useClient} from '#lib/ui/client-context.js';
  const delivery=useClient().feedback;
  import { providePreviewPlayback } from '#lib/playback/context.svelte.js';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import MediaHero from '#lib/ui/components/MediaHero.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import ProfileBackgroundMenu from '#lib/ui/components/ProfileBackgroundMenu.svelte';
  import Header from '#lib/ui/components/Header.svelte';
  import Heading from '#lib/ui/components/Heading.svelte';
  import Shelf from '#lib/ui/components/Shelf.svelte';
  import Discover from '../discover/+page.svelte';
  import Progress from '../progress/+page.svelte';
  import Lists from '../lists/+page.svelte';
  import MediaDetails from '#lib/ui/components/MediaDetails.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Field from '#lib/ui/components/Field.svelte';
  import SectionDetails from '#lib/ui/pages/SectionDetails.svelte';
  import DetailOverlay from '#lib/ui/components/DetailOverlay.svelte';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import Toast from '#lib/ui/components/Toast.svelte';
  import PersonalTaste from '#lib/profile/PersonalTaste.svelte';
  import ListOverview from '#lib/ui/components/ListOverview.svelte';
  import ForYou from '../for-you/+page.svelte';
  import MainPageSkeleton from '#lib/ui/pages/MainPageSkeleton.svelte';
  import TasteComparison from '#lib/profile/TasteComparison.svelte';
  import { comparisonMedia } from '#lib/social/taste.js';
  import DetailCard from '#lib/ui/components/DetailCard.svelte';
  import PlanAction from '#lib/planning/PlanAction.svelte';
  import ShareAction from '#lib/sharing/ShareAction.svelte';
  import { profileActivityPanels, profileBreakdownPanels } from '#lib/ui/insights/profile.js';
  import { mediaOverviewPanels } from '#lib/ui/insights/media.js';
  import { readingCard, readingHero, readingFacts } from '#lib/reading/presentation.js';
  import { overviewPanels } from '#lib/ui/insights/overview.js';
  import { musicCard } from '#lib/music/presentation.js';
  import { gameCard } from '#lib/games/presentation.js';
  import { movie, show, items, music, track, days, today, id } from './demo/fixtures';

  let { name, scenario }: { name: string; scenario: string } = $props();
  let retried = $state(false);
  const tasteExample = $derived.by(() => {
    const unknown = scenario === 'unknown';
    const stats = (completed: number, active: number) => ({
      total: completed + active, completed, active, planned: 0, dropped: 0, rated: 0, reacted: 0,
    });
    return {
      comparison: {
        score: unknown ? null : 78,
        sampleLimit: 300,
        total: unknown ? 0 : items.length,
        page: 1,
        pages: 1,
        media: comparisonMedia.map(({ value: medium }) => ({
          medium,
          score: unknown ? null : 78,
          comparison:{score:unknown?null:78,viewing:{shared:unknown?0:10,onlyYou:unknown?0:4,onlyFriend:unknown?0:2},
            preferences:{score:unknown?null:82,traits:unknown?0:4,examples:[]},agreement:{works:0,score:null}},
          signals: { genres: { score: unknown ? null : 82, shared: unknown ? 0 : 4, left: unknown ? 0 : 8, right: unknown ? 0 : 6, weight: 30 } },
          stats: { you: stats(unknown ? 0 : 24, unknown ? 0 : 3), friend: stats(unknown ? 0 : 18, unknown ? 0 : 2) },
          overlapCounts: { shared: unknown ? 0 : 12, onlyYou: unknown ? 0 : 4, onlyFriend: unknown ? 0 : 2 },
          progressComparisons: [],
        })),
      },
      items: unknown ? [] : items,
      medium: 'all' as const,
      overlap: 'shared' as const,
    };
  });
  providePreviewPlayback();
  let opened = $state(false), range = $state(50), enabled = $state(true), title = $state(''), selected = $state('one');
  let detailStep=$state(0);
  let profileSection = $state('overview');
  $effect(() => {profileSection = scenario==='lists'||scenario==='taste' ? scenario : 'overview';});
  const profileSections = [
    { value: 'overview', label: 'Overview' },
    { value: 'insights', label: 'Statistics' },
  ];
  let DynamicFeed = $state<typeof import('#lib/recommendations/DynamicFeed.svelte').default>();
  let dynamicFailure = $state('');
  $effect(() => {
    if (name !== 'recommendations.dynamic') return;
    let active = true;
    void import('#lib/recommendations/DynamicFeed.svelte').then(module => { if (active) DynamicFeed = module.default; }).catch(() => { if (active) dynamicFailure = 'The recommendation example could not load.'; });
    return () => { active = false; };
  });
  const displayName = $derived(scenario === 'long' ? 'An unusually long display name for checking profile wrapping' : 'Alex Example');
  const background = $derived(scenario !== 'no-art' ? '/coast-mark.png' : null);
  const reading = { id: '00000000-0000-4000-8000-000000000079', kind: 'book' as const, provider: 'openlibrary' as const, externalId: 'OL123W', title: 'A different chapter', authors: ['Alex Example'], subjects: ['Fantasy'], sourceUrl: 'https://openlibrary.org/works/OL123W', coverUrl: '/coast-mark.png', overview: 'Fictional reading metadata for the existing shared presentation.', publishedYear: 2026 };
  const game = gameCard({ id: '00000000-0000-4000-8000-000000000078', title: 'Preview game', platforms: ['PC'], genres: ['Adventure'], developers: ['Preview studio'], publishers: [], posterPath: '/coast-mark.png', available: true });
  const musicItems = [musicCard(music, id), musicCard(track, id)];
  const progressPanels = $derived([...profileActivityPanels(days, today, 'month', '/profile/preview'), ...profileBreakdownPanels([{ name: 'Drama', count: 8, filter: 'Drama' }, { name: 'Adventure', count: 4, filter: 'Adventure' }], [{ value: 4, count: 6 }, { value: 4.5, count: 3 }], 'month', '/profile/preview')]);
</script>

<div class="feature-examples" onclickcapture={event => { if ((event.target as Element).closest('a')) event.preventDefault(); }} onsubmitcapture={event => event.preventDefault()}>
  {#if name === 'profile.identity'}
    {#if scenario === 'private'}<p class="small quiet">The profile visibility decision omits identity details in this scenario. No private profile data is supplied.</p>
    {:else}
      {@const own = ['self','taste','lists'].includes(scenario)}
      <MediaHero size="compact" identity={{
        id: 'preview-profile', title: displayName, subtitle: '@preview', backdrop: background,
        description: scenario === 'long'
          ? 'A fictional biography with room for favourite stories, music and games. '.repeat(8)
          : 'Stories, music and everything in between.',
      }}>
        {#snippet logoCard()}
          <div class="profile-avatar-card"><MediaCard
            item={{ id, kind: 'person', title: displayName, poster: background, href: null }}
            showCaption={false} showPrimaryAction={false} /></div>
        {/snippet}
        {#snippet segments()}
          <SegmentedControl label="Profile sections"
            options={own ? [...profileSections, {value:'taste', label:'Taste'}, { value: 'lists', label: 'Lists' }] : profileSections}
            value={profileSection} onchange={value => profileSection = value} />
        {/snippet}
        {#snippet actions()}
          <div>
            {#if own}<Button size="hero" onclick={() => delivery.notify('Preview edit requested.')}>Edit</Button>{/if}
            <ProfileBackgroundMenu copyLink={() => delivery.notify('Profile link copied.')} owner={own} />
          </div>
        {/snippet}
      </MediaHero>
      {#if profileSection === 'lists' && own}<ListOverview lists={[{id,name:'Weekend films'}]} username="preview" />
      {:else if profileSection === 'taste'}<PersonalTaste data={[{medium:'movie',works:12,worksWithSignals:9,consumedWorks:12,repeatedWorks:2,explicitWorks:6,inferredWorks:3,ratings:6,medianRating:4,updatedAt:new Date(today),signals:{}}]} />
      {:else if profileSection === 'insights'}<Shelf title="Statistics" size="panel" panels={progressPanels} />
      {:else}<Shelf title="Watching" {items} /><Shelf title="Activity" {items} />{/if}
    {/if}

  {:else if name === 'profile.insights'}
    {#if scenario === 'activity'}<Shelf title="Insights" size="panel" artworkOptions={false} panels={progressPanels} />
    {:else}<TasteComparison data={tasteExample} href="/profile/alex-example?section=taste" navigate={() => {}} />
    {/if}
  {:else if name === 'pages.browse'}
    {#if scenario === 'hero-loading'}<MainPageSkeleton title="For You" hero />
    {:else if scenario === 'library-loading'}<MainPageSkeleton title="Library" />
    {:else if scenario === 'load-error' && !retried}<MainPageSkeleton title="Discover" failed onretry={() => { retried = true; }} />
    {:else if scenario === 'for-you'||scenario === 'empty'}<ForYou data={{action:'watch', overview:{heroes:scenario==='empty'?[]:[movie],heroNext:null}, activityFilters:{audience:'all',period:'all',mediaKind:'all',activityType:'all'}}} />
    {:else if scenario === 'discover' || scenario === 'load-error'}<Discover data={{selection:{surface:'watch',section:'trending',kind:'all',page:1},selected:undefined,overview:{featured:[movie],configured:true,tmdb:true}}}/>
    {:else if scenario === 'search'}<Heading variant="page" title="Search" /><Shelf title="Available" items={[{ ...movie, available: true }]} /><Shelf title="Unavailable" items={[readingCard(reading), game]} />
    {:else if scenario === 'library'}<Heading variant="page" title="Library" /><Shelf source={{ type: 'library', surface: 'watch', collection: false }} />
    {:else if scenario === 'progress'}<Progress data={{surface:'continue',username:'preview',isOwner:true,actionScoped:false,profileContext:false,progress:{items,page:1,pages:1,total:2,view:'watching',category:'screen',kind:'all',scope:'all'}}}/>
    {:else if scenario === 'lists'}<Lists data={{overviewHref:'/profile/preview?section=lists',detail:{lists:[],selected:null,items,total:2,page:1,pages:1,pageSize:24,view:'watchlist',filter:'all',kind:'all',scope:'all'}}}/>
    {:else if scenario === 'music'}<Heading variant="page" title="Music" /><Shelf title="Albums and tracks" items={musicItems} shape="square" layout="grid" />
    {:else if scenario === 'games'}<Heading variant="page" title="Games" /><Shelf title="Your games" items={[game]} shape="poster" layout="grid" />
    {:else if scenario === 'planning'}<Heading title="Planning" variant="page" /><Shelf title="Your plans" items={[movie, readingCard(reading)]} layout="grid" availability={false}>{#snippet details()}<div class="row"><Button compact onclick={() => delivery.notify('Preview start requested.')}>Start</Button><Button compact emphasis="subtle" onclick={() => delivery.notify('Preview cancellation requested.')}>Cancel</Button></div>{/snippet}</Shelf>{/if}

  {:else if name === 'recommendations.dynamic'}
    <p class="small quiet">The production dynamic feed uses a finite synthetic definition set. Scroll to its bottom to reveal one row at a time.</p>
    {#if dynamicFailure}<Toast kind="error" text={dynamicFailure} />{:else if DynamicFeed}<DynamicFeed />{:else}<p class="small quiet" role="status">{'Loading the recommendation example…'}</p>{/if}
  {:else if name === 'planning.action'}
    <Button onclick={() => opened = true}>Open planning dialog</Button><PlanAction workId={id} title={movie.title} partyAllowed bind:open={opened} />
  {:else if name === 'sharing.action'}
    <Button onclick={() => opened = true}>Open sharing dialog</Button><ShareAction workId={id} title={scenario==='reading'?reading.title:movie.title} reading={scenario==='reading'} bind:open={opened} />
  {:else if name === 'sharing.landing'}
    {#if scenario === 'party'}<Heading title="Synced session" variant="page" description="Join with your own Jellyfin source. Playback follows the host." /><Button onclick={() => delivery.notify('Preview join requested. No party is joined.')}>Join session</Button>
    {:else}<Heading title="Shared invitation" variant="page" description="Play this shared item. You control your own playback." />{#if scenario === 'expired'}<p>This preview invitation has expired.</p>{:else}<Button onclick={() => delivery.notify('Preview invitation requested. No playback starts.')}>Open invitation</Button>{/if}{#if scenario === 'error'}<Toast kind="error" text="This preview invitation could not be opened." />{/if}{/if}
  {:else if name === 'media.details'}
    <Button onclick={() => {detailStep=0;opened=true;}}>Open media details</Button><DetailOverlay bind:open={opened} sectionPage={scenario==='row'} contentKey={scenario==='row'?'/progress?view=watching':scenario==='section'?`/media/${id}?section=related`:String(detailStep)} onback={detailStep?()=>detailStep=0:undefined} editions={scenario==='editions'?[{value:'theatrical',label:'Theatrical'},{value:'extended',label:'Extended Edition'}]:[]}>{#if scenario==='row'}<SectionDetails href="/progress?view=watching" />{:else if scenario === 'error'}<Toast kind="error" text={'These preview details could not be loaded.'} />{:else}<MediaDetails detailHref={scenario==='section'?`/media/${id}?section=related`:undefined} view={{hero:scenario!=='section',item:scenario==='reading'?readingHero(reading):detailStep?show:movie}} model={scenario==='section'?undefined:{insights:{selection:'overview',tabs:[{value:'overview',label:'Overview',panels:scenario==='reading'?overviewPanels(reading.overview,readingFacts(reading)):mediaOverviewPanels(movie)}]}}}>{#if scenario==='nested'}<Button onclick={()=>detailStep=1}>Open related preview</Button>{/if}<Shelf title="Related titles" items={items} layout={scenario==='section'?'grid':'row'} filterBy={scenario==='section'?'watched':'none'} /></MediaDetails>{/if}</DetailOverlay>
  {:else if name === 'app.shell'}
    {#if scenario === 'error'}<div class="content page"><EmptyState level={1} title="Page not found" description="This fictional page could not be found."><Button href="/for-you">Back to For You</Button></EmptyState></div>
    {:else}<div class="shell-example"><Header user={scenario === 'guest' ? null : { username: 'preview', role: 'admin' }} unread={2} friendRequests={1} /></div>{/if}
  {:else if name === 'ui.native'}
    {#if scenario === 'inputs'}<form class="stack form-width"><Field label="Title"><input bind:value={title} maxlength="120" /></Field><Field label="Selection"><select bind:value={selected}><option value="one">One</option><option value="two">Two</option></select></Field><Field label="Description"><textarea rows="3"></textarea></Field><Field label="Local file"><input type="file" /></Field><Field label="Position"><input type="range" min="0" max="100" bind:value={range} /></Field><label class="check"><input type="checkbox" bind:checked={enabled} />Enable this preview option</label></form>
    {:else if scenario === 'notices'}<div class="stack"><Toast text="An informational notice." /><Toast text="The preview operation completed." /><Toast kind="error" text="The preview operation could not complete." /></div>
    {:else if scenario === 'badges'}<div class="row"><span class="badge">Pending approval</span><span class="badge available">Available</span></div>
    {:else if scenario === 'disclosure'}<details><summary>Read more</summary><p>Existing native disclosure with keyboard and browser behavior.</p></details><div class="overflow"><table class="table"><thead><tr><th scope="col">Item</th><th scope="col">State</th></tr></thead><tbody><tr><td>Preview title</td><td>Available</td></tr></tbody></table></div>
    {/if}
  {:else if name === 'foundation.controls'}
    {#if scenario === 'sizes'}<div class="row"><Button compact>Compact</Button><Button>Standard</Button><Button size="segment">Segment</Button><Button size="hero">Hero</Button><Button size="icon" icon="play" label="Icon control" /></div><p class="small quiet">Shared compact, ordinary, segment and hero control tokens. Coarse-pointer targets follow the existing media query.</p>
    {:else if scenario === 'focus'}<div class="row"><Button>Focus with Tab</Button><Button disabled>Disabled</Button><Button pressed>Pressed</Button><Button menu text="Actions" label="Actions"><Button item>Preview action</Button><Button item disabled disabledReason="This preview choice is unavailable">Unavailable</Button></Button></div>
    {:else if scenario === 'motion'}<Button onclick={() => enabled = !enabled} pressed={enabled}>Toggle existing feedback</Button><p class="small quiet">Button feedback and skeleton animation use the current motion rules. The operating system’s reduced-motion preference remains authoritative.</p><Shelf title="Loading titles" items={[]} busy hideEmpty={false} />
    {:else if scenario === 'surfaces'}<div class="stack"><div class="row"><Button material="clear">Clear glass</Button><Button material="glassLight">Light glass</Button><Button material="glassDark">Dark glass</Button><Button fallback>Blur fallback</Button><Button emphasis="subtle">Subtle</Button></div><DetailCard title="Solid detail surface"><p>Existing neutral detail-card surface.</p></DetailCard></div>{/if}
  {/if}
</div>

<style>

  .feature-examples { min-width: 0; max-width:100%; }
  .feature-examples:has(.shell-example) { width:100%; }
  .profile-avatar-card { height: 100%; aspect-ratio: 1; }
  .shell-example { position: relative; contain: layout paint; min-height: 180px; }

</style>
