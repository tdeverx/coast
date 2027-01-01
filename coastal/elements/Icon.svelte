<!-- One size, one stroke: a little heavier than the text beside it. The pictures are Hugeicons, the library Coast uses. -->
<script module lang="ts">
  import {
    Alert02Icon,
    AudioWave01Icon,
    FourKIcon,
    HourglassIcon,
    FireIcon,
    Flag02Icon,
    BubbleChatTranslateIcon,
    PuzzleIcon,
    DashboardSpeed01Icon,
    TrendingUpIcon,
    ChampionIcon,
    ArrowDown01Icon,
    Delete02Icon,
    PencilEdit02Icon,
    File01Icon,
    GlobeIcon,
    Mail01Icon,
    MinusSignIcon,
    Undo02Icon,
    UnfoldMoreIcon,
    ViewIcon,
    ViewOffIcon,
    ArrowLeft01Icon,
    ArrowLeft02Icon,
    ArrowRight01Icon,
    ArrowRight02Icon,
    ArrowUp02Icon,
    ArrowUpRight01Icon,
    BubbleChatIcon,
    AtSignIcon,
    AudioBook01Icon,
    BookImageIcon,
    BookOpen01Icon,
    Bookmark01Icon,
    Calendar03Icon,
    Cancel01Icon,
    CancelCircleIcon,
    CaseLowerIcon,
    GridViewIcon,
    CaseUpperIcon,
    CheckmarkCircle02Icon,
    Clock01Icon,
    CloudMidRainIcon,
    CloudSnowIcon,
    Copy01Icon,
    CropIcon,
    DiscoverCircleIcon,
    Download01Icon,
    FavouriteIcon,
    Film01Icon,
    FingerPrintIcon,
    Tv01Icon,
    Tv02Icon,
    FilterHorizontalIcon,
    FolderLibraryIcon,
    ForwardIcon,
    FullScreenIcon,
    GameController01Icon,
    GoBackward10SecIcon,
    GoForward30SecIcon,
    HdIcon,
    HeadphonesIcon,
    HistoryIcon,
    Home01Icon,
    Image01Icon,
    InformationCircleIcon,
    InternetAntenna03Icon,
    Key01Icon,
    LaptopIcon,
    Layers01Icon,
    LeftToRightListBulletIcon,
    LibraryIcon,
    Link01Icon,
    ListChecksIcon,
    Logout01Icon,
    LogoutCircle01Icon,
    Menu01Icon,
    MinusSignCircleIcon,
    Moon02Icon,
    MoreHorizontalIcon,
    MusicNote01Icon,
    NextIcon,
    Notification01Icon,
    OrbitIcon,
    PauseIcon,
    ThumbsUpIcon,
    ThumbsDownIcon,
    PictureInPictureOnIcon,
    PinIcon,
    PinOffIcon,
    PlayIcon,
    PlusSignIcon,
    Refresh01Icon,
    RefreshIcon,
    ReplayIcon,
    RulerIcon,
    SaveIcon,
    Search01Icon,
    SearchList01Icon,
    ServerStack01Icon,
    Settings01Icon,
    Settings05Icon,
    Share01Icon,
    Shield01Icon,
    ShuffleIcon,
    SkipBackIcon,
    SlidersHorizontalIcon,
    SmartPhone01Icon,
    SmileIcon,
    SparkleIcon,
    StarIcon,
    StopIcon,
    SubtitleIcon,
    Tick02Icon,
    Ticket01Icon,
    TvMinimalPlayIcon,
    Upload01Icon,
    UserCheck01Icon,
    UserIcon,
    UserMultipleIcon,
    VolumeHighIcon,
    VolumeOffIcon,
  } from '@hugeicons/core-free-icons';
  import { centre } from './centre';

  /** A name says what the picture is. The first part has the names of Coast's own Icon. */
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
    find: SearchList01Icon,
    play: PlayIcon,
    party: TvMinimalPlayIcon,
    pause: PauseIcon,
    stop: StopIcon,
    exit: LogoutCircle01Icon,
    pin: PinIcon,
    unpin: PinOffIcon,
    rewind: GoBackward10SecIcon,
    forward: GoForward30SecIcon,
    plus: PlusSignIcon,
    check: Tick02Icon,
    checkCircle: CheckmarkCircle02Icon,
    closeCircle: CancelCircleIcon,
    ruler: RulerIcon,
    uppercase: CaseUpperIcon,
    lowercase: CaseLowerIcon,
    atSign: AtSignIcon,
    heart: FavouriteIcon,
    thumbsUp: ThumbsUpIcon,
    thumbsDown: ThumbsDownIcon,
    star: StarIcon,
    sparkle: SparkleIcon,
    more: MoreHorizontalIcon,
    menu: Menu01Icon,
    info: InformationCircleIcon,
    close: Cancel01Icon,
    left: ArrowLeft01Icon,
    arrowLeft: ArrowLeft02Icon,
    right: ArrowRight01Icon,
    bell: Notification01Icon,
    settings: Settings01Icon,
    settings05: Settings05Icon,
    list: LeftToRightListBulletIcon,
    bookmark: Bookmark01Icon,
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
    tv: Tv02Icon,
    antenna: Tv01Icon,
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
    grid: GridViewIcon,
    userCheck: UserCheck01Icon,

    headphones: HeadphonesIcon,
    book: BookOpen01Icon,
    audiobook: AudioBook01Icon,
    comic: BookImageIcon,
    music: MusicNote01Icon,
    orbit: OrbitIcon,
    external: ArrowUpRight01Icon,
    chat: BubbleChatIcon,
    send: ArrowUp02Icon,
    moon: Moon02Icon,
    hd: HdIcon,
    aloft: PictureInPictureOnIcon,
    skip: NextIcon,
    autoplay: ForwardIcon,
    rain: CloudMidRainIcon,
    snow: CloudSnowIcon,
    warning: Alert02Icon,
    down: ArrowDown01Icon,
    choose: UnfoldMoreIcon,
    fingerprint: FingerPrintIcon,
    eye: ViewIcon,
    eyeOff: ViewOffIcon,
    mail: Mail01Icon,
    trash: Delete02Icon,
    pencil: PencilEdit02Icon,
    minus: MinusSignIcon,
    undo: Undo02Icon,
    file: File01Icon,
    globe: GlobeIcon,
    laptop: LaptopIcon,
    phone: SmartPhone01Icon,
    trophy: ChampionIcon,
    uhd: FourKIcon,
    wave: AudioWave01Icon,
    hourglass: HourglassIcon,
    fire: FireIcon,
    flag: Flag02Icon,
    translate: BubbleChatTranslateIcon,
    puzzle: PuzzleIcon,
    speed: DashboardSpeed01Icon,
    rising: TrendingUpIcon,
  } as const;
  export type IconName = keyof typeof icons;
  /** Every one there is, for something that shows them all. */
  export const iconNames = Object.keys(icons) as IconName[];

  /** By how much one is drawn larger round its middle, where the library leaves so much room round it that it looks small beside the others. by hand: from 14 across to 20, as large as a compass */
  const larger: Partial<Record<IconName, number>> = { sparkle: 20 / 14 };
  /** All that is in such a path counts from the corner, so each number in it can go away from the middle by itself. by hand: 12, half of the 24 it is drawn in */
  const grow = (path: string, by: number) => path.replace(/-?[\d.]+/g, (at) => String(+(12 + (Number(at) - 12) * by).toFixed(3)));
  /** The library sets its own stroke on every shape. Only the shape is taken, the weight is ours. */
  const shapes = Object.fromEntries(Object.entries(icons).map(([name, icon]) => [name,
    icon.map(([tag, { key, stroke, strokeWidth, strokeLinecap, strokeLinejoin, ...shape }]) => { const by = larger[name as IconName]; return { tag, shape: by && 'd' in shape ? { ...shape, d: grow(String(shape.d), by) } : shape }; })]));
  /** Solid, as on any player. */
  const solid = new Set<IconName>(['play', 'pause', 'stop']);
  /** One closed shape, so it can be filled when it is on. */
  const fillable = new Set<IconName>(['heart', 'star', 'bookmark', 'bell', 'chat', 'pin', 'moon']);
  /** What stands inside the shape goes when it is filled, or it would be lost in it. The shape itself comes first. Nothing stands inside a bell or a pin, their other part hangs under it. */
  const whole = new Set<IconName>(['bell', 'pin']);
  const parts = (name: IconName, full: boolean) => (full && fillable.has(name) && !whole.has(name) ? shapes[name]!.slice(0, 1) : shapes[name]!);
</script>
<script lang="ts">
  import { useMotion } from '../materials/linked.svelte';
  let { name, size = 'normal', tone, on = false, turned }: {
    name: IconName;
    /** Small beside small text, large in a large button. */
    size?: 'small' | 'normal' | 'large';
    /** How it went. Only for news of that, and next to words that say it too. */
    tone?: 'success' | 'warning' | 'info' | 'danger';
    /** Filled in, where the picture is one closed shape, like a heart, a moon or what someone says. The others stay as they are. */
    on?: boolean;
    /** Turns a quarter round and back, like the arrow of something that opens in place. Or as many degrees as said. */
    turned?: boolean | number;
  } = $props();
  const { follow } = useMotion();
  const [across, down] = $derived(centre[name] ?? [0, 0]);
</script>

<!-- by hand: a quarter of a turn -->
<svg viewBox="0 0 24 24" aria-hidden="true" data-share data-tone={tone} data-size={size} class:solid={solid.has(name) || (on && fillable.has(name))} class:turns={turned !== undefined} {@attach follow('--turn', () => (turned === undefined ? undefined : typeof turned === 'number' ? turned : turned ? 90 : 0), 'push', 'deg')}><g style:--across="{across}px" style:--down="{down}px">{#each parts(name, on) as { tag, shape }, part (part)}<svelte:element this={tag} {...shape} />{/each}</g></svg>

<style>
  /* Alone in a circle, or in the round end of a badge, it stands where it looks centred. Anywhere else its edges line up with the text and the icons round it. */
  :global(:where(.coastal-surface)) { --round: 0; }
  :global(.coastal-surface:is([data-shape='circle'], [data-leads])) { --round: 1; }
  /* A number stands in this one, in the middle of the picture. */
  :global(.badge) g { --round: 0; }
  g { --across: 0px; --down: 0px; transform: translate(calc(var(--round, 0) * var(--across)), calc(var(--round, 0) * var(--down))); }
  svg { --icon: var(--size-icon); display: block; flex: none; width: var(--icon); height: var(--icon); fill: none; stroke: currentColor; stroke-width: 2.7; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
  [data-size='small'] { --icon: var(--size-icon-small); }
  [data-size='large'] { --icon: var(--size-icon-large); }
  [data-tone] { color: var(--tone); }
  .solid { fill: currentColor; }
  .turns { --turn: 0turn; rotate: var(--turn); }
</style>
