<script module lang="ts">
  import {
    FilterHorizontalIcon,
    SmileIcon,
    UserIcon,
    Key01Icon,
    Ticket01Icon,
    UserMultipleIcon,
    Home01Icon,
    LibraryIcon,
    FolderLibraryIcon,
    DiscoverCircleIcon,
    Search01Icon,
    PlayIcon,
    TvMinimalPlayIcon,
    PauseIcon,
    StopIcon,
    GoBackward10SecIcon,
    GoForward30SecIcon,
    PlusSignIcon,
    Tick02Icon,
    CheckmarkCircle02Icon,
    CancelCircleIcon,
    RulerIcon,
    CaseUpperIcon,
    CaseLowerIcon,
    AtSignIcon,
    FavouriteIcon,
    StarIcon, TrophyIcon,
    SparkleIcon,
    MoreHorizontalIcon,
    Menu01Icon,
    InformationCircleIcon,
    Cancel01Icon,
    ArrowLeft01Icon,
    ArrowLeft02Icon,
    ArrowRight01Icon, UnfoldMoreIcon,
    Notification01Icon,
    Settings01Icon,
    Settings05Icon,
    LeftToRightListBulletIcon,
    Bookmark01Icon,
    Logout01Icon,
    VolumeHighIcon,
    VolumeOffIcon,
    SubtitleIcon,
    CropIcon,
    FullScreenIcon,
    RefreshIcon,
    Refresh01Icon,
    ServerStack01Icon,
    InternetAntenna03Icon,
    Clock01Icon,
    Film01Icon,
    GameController01Icon,
    ArrowRight02Icon,
    Download01Icon,
    Upload01Icon,
    Copy01Icon,
    SaveIcon,
    Shield01Icon,
    SlidersHorizontalIcon,
    ListChecksIcon,
    Share01Icon,
    Link01Icon,
    MinusSignCircleIcon, MinusSignIcon,
    Image01Icon,
    SkipBackIcon,
    ShuffleIcon,
    Layers01Icon,
    HistoryIcon,
    ReplayIcon,
    Calendar03Icon,
    UserCheck01Icon,
  } from '@hugeicons/core-free-icons';

  const icons = {
    filter: FilterHorizontalIcon,
    smile: SmileIcon,
    user: UserIcon,
    key: Key01Icon,
    ticket: Ticket01Icon,
    friends: UserMultipleIcon,
    home: Home01Icon,
    library: LibraryIcon,
    collection: FolderLibraryIcon,
    discover: DiscoverCircleIcon,
    search: Search01Icon,
    play: PlayIcon,
    party: TvMinimalPlayIcon,
    pause: PauseIcon,
    stop: StopIcon,
    rewind: GoBackward10SecIcon,
    forward: GoForward30SecIcon,
    plus: PlusSignIcon, minus: MinusSignIcon,
    check: Tick02Icon,
    checkCircle: CheckmarkCircle02Icon,
    closeCircle: CancelCircleIcon,
    ruler: RulerIcon,
    uppercase: CaseUpperIcon,
    lowercase: CaseLowerIcon,
    atSign: AtSignIcon,
    heart: FavouriteIcon,
    star: StarIcon, trophy: TrophyIcon,
    sparkle: SparkleIcon,
    more: MoreHorizontalIcon,
    menu: Menu01Icon,
    info: InformationCircleIcon,
    close: Cancel01Icon,
    left: ArrowLeft01Icon,
    arrowLeft: ArrowLeft02Icon,
    right: ArrowRight01Icon, chevronsUpDown: UnfoldMoreIcon,
    bell: Notification01Icon,
    settings: Settings01Icon,
    settings05: Settings05Icon,
    list: LeftToRightListBulletIcon,
    bookmark: Bookmark01Icon,
    request: PlusSignIcon,
    logout: Logout01Icon,
    volume: VolumeHighIcon,
    muted: VolumeOffIcon,
    subtitles: SubtitleIcon,
    crop: CropIcon,
    fullscreen: FullScreenIcon,
    refresh: RefreshIcon,
    retry: Refresh01Icon,
    server: ServerStack01Icon,
    broadcast: InternetAntenna03Icon,
    clock: Clock01Icon,
    film: Film01Icon,
    gamepad: GameController01Icon,
    arrow: ArrowRight02Icon,
    download: Download01Icon,
    upload: Upload01Icon,
    copy: Copy01Icon,
    save: SaveIcon,
    shield: Shield01Icon,
    sliders: SlidersHorizontalIcon,
    checklist: ListChecksIcon,
    share: Share01Icon,
    link: Link01Icon,
    minusCircle: MinusSignCircleIcon,
    image: Image01Icon,
    skipBack: SkipBackIcon,
    shuffle: ShuffleIcon,
    layers: Layers01Icon,
    history: HistoryIcon,
    replay: ReplayIcon,
    calendar: Calendar03Icon,
    userCheck: UserCheck01Icon,
  } as const;
  export type IconName = keyof typeof icons | 'trakt' | 'jellyfin' | 'seerr' | 'steam';
  // Fill only closed silhouettes; utility and navigation paths stay outlined.
  const transportIcons = new Set<IconName>(['play', 'pause', 'stop']);
  const fillableIcons = new Set<IconName>([...transportIcons, 'heart', 'star', 'sparkle', 'bookmark', 'collection', 'image']);
</script>

<script lang="ts">
  import { HugeiconsIcon } from '@hugeicons/svelte';
  import { labelScale } from './label-scale.mjs';
  import jellyfinMark from '#lib/ui/icons/jellyfin.svg?url';
  import seerrMark from '#lib/ui/icons/seerr.svg?url';
  import steamMark from '#lib/ui/icons/steam.svg?url';
  const [[, imageSun], [, imageFrame], [, imageLandscape]] = Image01Icon;
  const imageMaskId = $props.id();
  let { name, size: legacySize = 20, filled, scale }: {
    name: IconName; size?: number; filled?: boolean; scale?: keyof typeof labelScale
  } = $props();
  const preset = $derived(scale ? labelScale[scale] : undefined);
  const size = $derived(preset?.size ?? legacySize);
  const showFill = $derived(
    fillableIcons.has(name) && (filled ?? transportIcons.has(name))
  );
</script>

<!-- The library binds icon geometry on mount; remount when the action changes. -->
{#key name}
  {#if name === 'jellyfin'}
    <img src={jellyfinMark} width={size} height={size} alt="" />
  {:else if name === 'steam' || name === 'seerr'}
    <img src={name === 'seerr' ? seerrMark : steamMark} width={size} height={size} alt="" />
  {:else if name === 'trakt'}
    <!-- Trakt's branded logo mark, https://app.trakt.tv/branding -->
    <svg width={size} height={size} viewBox="-2 -2 64 64" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M56.00 38.95A27.5 27.5 0 1 1 36.19 3.20" />
        <path d="M16.93 27.11L35.82 42.96M29.92 34.75L53.89 6.17M56.69 18.31L42.49 35.24M26.88 22.41L23.36 19.45" />
      </g>
    </svg>
  {:else if name === 'collection' && showFill}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d="M7.5 4C7.5 3.53406 7.5 3.30109 7.57612 3.11732C7.67761 2.87229 7.87229 2.67761 8.11732 2.57612C8.30109 2.5 8.53406 2.5 9 2.5H15C15.4659 2.5 15.6989 2.5 15.8827 2.57612C16.1277 2.67761 16.3224 2.87229 16.4239 3.11732C16.5 3.30109 16.5 3.53406 16.5 4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M5 8C5 7.53406 5 7.30109 5.07612 7.11732C5.17761 6.87229 5.37229 6.67761 5.61732 6.57612C5.80109 6.5 6.03406 6.5 6.5 6.5H17.5C17.9659 6.5 18.1989 6.5 18.3827 6.57612C18.6277 6.67761 18.8224 6.87229 18.9239 7.11732C19 7.30109 19 7.53406 19 8Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M16.2627 10.5H7.73725C5.15571 10.5 3.86494 10.5 3.27143 11.3526C2.67793 12.2052 3.11904 13.4258 4.00126 15.867L5.08545 18.867C5.54545 20.1398 5.77545 20.7763 6.2889 21.1381C6.80235 21.5 7.47538 21.5 8.82143 21.5H15.1786C16.5246 21.5 17.1976 21.5 17.7111 21.1381C18.2245 20.7763 18.4545 20.1398 18.9146 18.867L19.9987 15.867C20.881 13.4258 21.3221 12.2052 20.7286 11.3526C20.1351 10.5 18.8443 10.5 16.2627 10.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    </svg>
  {:else if name === 'image' && showFill}
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <mask id={imageMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" />
        <circle cx={imageSun.cx} cy={imageSun.cy} r={imageSun.r} fill="black" stroke="black" stroke-width="2" />
        <path d={String(imageLandscape.d)} fill="none" stroke="black" stroke-width="2" stroke-linecap="round" />
      </mask>
      <path d={String(imageFrame.d)} fill="currentColor" stroke="currentColor" stroke-width="2" mask={`url(#${imageMaskId})`} />
    </svg>
  {:else}
  <HugeiconsIcon
    icon={icons[name]}
    {size}
    data-icon-size={scale}
    strokeWidth={showFill && name !== 'star' ? 2 : preset?.stroke ?? 2}
    class={showFill ? 'coast-icon-filled' : undefined}
    aria-hidden="true"
    focusable="false"
  />
  {/if}
{/key}

<style>
  :global(svg.coast-icon-filled) {
    fill: currentColor;
  }
</style>
