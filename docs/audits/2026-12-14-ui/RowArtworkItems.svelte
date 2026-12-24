<script lang="ts">
  import ChoiceGroup from './ChoiceGroup.svelte';
  import MenuFieldBranch from './MenuFieldBranch.svelte';
  import FieldItem from './FieldItem.svelte';
  import type { ArtworkPriority } from '#lib/ui/types.js';

  import { artworkTypes } from '#lib/artwork.js';
  import type { MediaCardShape, MediaCardArtwork, MediaCardOverlay } from '#lib/ui/types.js';
  let {
    artworkOptions = true,
    mediaKind = 'screen',
    overridePriority = $bindable(null),
    overrideShape = $bindable(null),
    overrideArtwork = $bindable(null),
    overrideOverlay = $bindable(null),
  }: {
    artworkOptions?: boolean;
    mediaKind?: 'screen' | 'music' | 'game' | 'reading';
    overridePriority?: ArtworkPriority | null;
    overrideShape?: MediaCardShape | null;
    overrideArtwork?: MediaCardArtwork | null;
    overrideOverlay?: MediaCardOverlay | null;
  } = $props();
  const overlays: { value: MediaCardOverlay; label: string }[] = [
    { value: 'none', label: 'None' },
    { value: 'logo', label: 'Logo' },
    { value: 'art', label: 'Clear art' },
    { value: 'disc', label: 'Disc' },
  ];
  const shapes: MediaCardShape[] = ['poster', 'square', 'circle', 'fanart', 'banner'];


  const artworkStyles = $derived([
    { value: 'auto', label: 'Automatic' },
    { value: 'none', label: 'None' },
    ...(mediaKind === 'screen'
      ? (['primary', 'backdrop', 'thumb', 'banner', 'screenshot'] as const)
      : mediaKind === 'game'
        ? (['primary', 'backdrop'] as const)
        : (['primary'] as const)
    ).map((value) => ({
      value,
      label: value === 'primary' && (mediaKind === 'music' || mediaKind === 'reading') ? 'Cover' : artworkTypes[value].label,
    })),
  ] satisfies { value: MediaCardArtwork; label: string }[]);
  const priorities: ArtworkPriority[] = [
    'episode-season-show',
    'episode-show-season',
    'season-episode-show',
    'season-show-episode',
    'show-season-episode',
    'show-episode-season',
  ];
</script>

  <MenuFieldBranch label="Shape" icon="crop">
    <ChoiceGroup label="Shape" value={overrideShape} options={shapes.map(value => ({ value, label: value === 'fanart' ? 'Landscape' : value[0].toUpperCase() + value.slice(1) }))} defaultOption change={value => overrideShape = value as typeof overrideShape} />
  </MenuFieldBranch>
  {#if artworkOptions}
    <MenuFieldBranch label="Artwork" icon="film">
      <ChoiceGroup label="Artwork" value={overrideArtwork} options={artworkStyles} defaultOption change={value => overrideArtwork = value as typeof overrideArtwork} />
    </MenuFieldBranch>
    {#if mediaKind === 'screen'}
      <MenuFieldBranch label="Prefer artwork from" icon="list">
        <ChoiceGroup label="Prefer artwork from" value={overridePriority} options={priorities.map(value => ({value, label: value.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join(' → ')}))} defaultOption change={value => overridePriority = value as typeof overridePriority} />
      </MenuFieldBranch>
      <MenuFieldBranch label="Overlay" icon="library">
        <ChoiceGroup label="Overlay" value={overrideOverlay} options={overlays} defaultOption change={value => overrideOverlay = value as typeof overrideOverlay} />
      </MenuFieldBranch>
    {/if}
  {/if}
  <div class="menu-divider" role="separator"></div>
  <FieldItem label="Reset artwork overrides" icon="refresh"
    disabled={!overridePriority && !overrideShape && !overrideArtwork && !overrideOverlay}
    choice={{selected:false,menu:{kind:'action',keepOpen:false},onselect:()=>{
      overridePriority=null;overrideShape=null;overrideArtwork=null;overrideOverlay=null;
    }}}/>
