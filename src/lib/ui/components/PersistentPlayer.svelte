<script lang="ts">
  import {page} from '$app/state';
  import { tick } from 'svelte';
  import { advanceMusic, playSavedMusicQueue, playMedia } from '#lib/playback/client.svelte.js';
  import { createPlaybackEngine } from '#lib/playback/engine.svelte.js';
  import { videoAutoplayReached } from '#lib/playback/listening.js';
  import { message } from '#lib/ui/client.js';
  import SubtitleMenu from './SubtitleMenu.svelte';
  import SubtitleSearchDialog from './SubtitleSearchDialog.svelte';
  import PlaybackQualityMenu from './PlaybackQualityMenu.svelte';
  import { liquidGlass } from '#lib/ui/materials/glass.js';
  import Icon from './Icon.svelte';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import PlaybackTimeline from './PlaybackTimeline.svelte';
  import NextEpisodeScreen from './NextEpisodeScreen.svelte';

  let { concealed = false }: { concealed?: boolean } = $props();
  // All it does lives in the engine. This is only how it looks.
  const engine = createPlaybackEngine({ concealed: () => concealed });
  const { player, preview, subtitles, update, metadata, tracePlayback, publishSystemPosition, playing, paused, waiting, seekingStarted, seekingEnded, ended, nativeFailure, videoReady, subtitleOutcome, updateCaptions, renderCaption, expandCurrent, playContinuation, refreshContinuation, loadSequenceNext, close, seek, toggle, mutePlayback, changeVideo, switchEdition, applySubtitles, fullscreen } = engine;
  const audioMode = $derived(engine.audioMode);
  const sharedMode = $derived(engine.sharedMode);
  const active = $derived(engine.active);
  const compact = $derived(engine.compact);
  const switchingVideo = $derived(engine.switchingVideo);
  const videoStyle = $derived(engine.videoStyle);
  const animateCrop = $derived(engine.animateCrop);
  const tracks = $derived(engine.tracks);
  const captions = $derived(engine.captions);
  const currentCard = $derived(engine.currentCard);
  const next = $derived(engine.next);
  const nextHandoff = $derived(engine.nextHandoff);
  const nextBusy = $derived(engine.nextBusy);
  const nextError = $derived(engine.nextError);
  const saving = $derived(engine.saving);
  const saved = $derived(engine.saved);
  const current = $derived(engine.current);
  const duration = $derived(engine.duration);
  const playedSeconds = $derived(engine.playedSeconds);
  const credits = $derived(engine.credits);
  const followingHost = $derived(engine.followingHost);
  const partyRoom = $derived(engine.partyRoom);
  const partyHost = $derived(engine.partyHost);
  const savedQueueRestriction = $derived(engine.savedQueueRestriction);
  const videoQuality = $derived(engine.videoQuality);
  const qualityDisabled = $derived(engine.qualityDisabled);
  const editions = $derived(engine.editions);
  const showQuality = $derived(engine.showQuality);
  const subtitleSearch = $derived(engine.subtitleSearch);
  const volume = $derived(engine.volume);
  const subtitle = $derived(engine.subtitle);
  const error = $derived(engine.error);
</script>


<audio
  bind:this={engine.audio}
  aria-label={audioMode ? player.session?.title : 'Music playback'}
  preload="metadata"
  ontimeupdate={() => { if (audioMode) update(); }}
  onloadedmetadata={() => { if (audioMode) { metadata(); tracePlayback('playback.ready'); } }}
  ondurationchange={() => { if (audioMode) publishSystemPosition(); }}
  onratechange={() => { if (audioMode) publishSystemPosition(); }}
  onplaying={() => { if (audioMode) playing(); }}
  onpause={() => { if (audioMode) paused(); }}
  onwaiting={() => { if (audioMode) waiting(); }}
  onseeking={() => { if (audioMode) seekingStarted(); }}
  onseeked={() => { if (audioMode) seekingEnded(); }}
  onended={() => { if (audioMode) void ended(); }}
  onerror={() => { if (audioMode) nativeFailure(); }}
><track kind="captions" /></audio>
{#snippet playbackVideo()}
<div bind:this={engine.host} class="player" class:active={active && !audioMode && !concealed} class:switching={!!switchingVideo}
  class:caption-clearance={!compact && (player.controlsVisible || player.paused)}
  aria-hidden={!active || audioMode || concealed} aria-busy={!!switchingVideo}>
  <video
    bind:this={engine.video}
    data-player="playback"
    aria-label={player.session?.title ?? 'Title playback'}
    class:positioned={!!videoStyle}
    class:animate-crop={animateCrop}
    style={videoStyle}
    playsinline
    preload={switchingVideo ? 'auto' : 'metadata'}
    ontimeupdate={() => { if (audioMode) return; update(); engine.videoTime(); }}
    onwaiting={() => { if (!audioMode) waiting(); }}
    onseeking={() => { if (!audioMode) tracePlayback('playback.seek'); }}
    onseeked={() => { if (!audioMode) { videoReady(); publishSystemPosition(); } }}
    oncanplay={videoReady}
    onloadedmetadata={() => { if (audioMode) return; metadata(); tracePlayback('playback.ready'); }}
    ondurationchange={() => { if (!audioMode) publishSystemPosition(); }}
    onratechange={() => { if (!audioMode) publishSystemPosition(); }}
    onplay={() => {
      if (!audioMode) player.paused = false;
    }}
  onplaying={() => { if (!audioMode) playing(); }}
    onpause={() => { if (!audioMode) paused(); }}
    onended={() => { if (!audioMode) void ended(); }}
    onerror={() => { if (!audioMode) nativeFailure(); }}
  >
    {#each tracks as track (track.url)}<track
        kind="subtitles"
        src={track.url}
        data-subtitle-index={track.index}
        srclang={track.language ?? 'en'}
        label={track.label}
        onload={()=>subtitleOutcome(track.index,'loaded')}
        onerror={()=>subtitleOutcome(track.index,'failed')}
        oncuechange={updateCaptions}
      />{/each}
  </video>
  {#if captions.length && !switchingVideo}
    <div class="video-captions">
      {#each captions as cue (cue)}<span use:renderCaption={cue}></span>{/each}
    </div>
  {/if}
</div>
{/snippet}
<NextEpisodeScreen item={currentCard} {next} fullscreen={!compact&&!nextHandoff} visible={(active||!!nextHandoff) && !audioMode && !concealed} handoffItem={nextHandoff}
  busy={nextBusy} error={nextError} saving={saving || player.loading} playerContent={playbackVideo}
  autoplay={(page.data.user?.settings.autoplayNext??true)&&(player.role!=='postplay'||saved||saving)}
  autoplayQualified={preview||videoAutoplayReached(current,player.session?.durationSeconds??duration,playedSeconds,credits)}
  countdownSeconds={page.data.user?.settings.autoplayCountdownSeconds??15} background={currentCard.backdrop || currentCard.poster || player.session?.artwork}
  onexpand={expandCurrent} onplay={playContinuation} onretry={()=>void refreshContinuation()}
  onskip={entry=>void loadSequenceNext(entry)}/>

{#if active && !concealed}
  <div
    class="playback-chrome"
    class:chrome-hidden={!compact && !player.controlsVisible && !player.paused}
    class:browsing={player.browsing}
    inert={!compact && !player.controlsVisible && !player.paused}
  >
    {#if sharedMode && player.role === 'postplay' && !error}<div class="postplay solid-surface">
        <Icon name="check" size={30} />
        <h2>{sharedMode?'Playback finished':'One more story, remembered.'}</h2>
        <p>
          {sharedMode?'This shared item has finished.':saving
            ? 'Saving your progress…'
            : saved
              ? 'Your watch history is up to date.'
              : 'Your progress could not be saved.'}
        </p>
        {#if next && !next.available}<p>{next.title} is next, but unavailable.</p>
          <Button

            onclick={() =>
              next?.sequence &&
              loadSequenceNext(next.sequence.entryId)}
            >Skip this item</Button
          >{:else if next}<Button
            icon="play"
            onclick={() =>
              !preview && next &&
              playMedia(next.id, {
                continuationId: player.continuationId || next.showId,
                sequence: next.sequence,
              }).catch((e) => (engine.error = message(e)))}
            >{next.kind === 'episode'
              ? `Play S${String(next.seasonNumber ?? 0).padStart(2, '0')}E${String(next.episodeNumber ?? 0).padStart(2, '0')}`
              : `Play ${next.title}`}</Button
          >{/if}<Button  onclick={close}
          >{sharedMode?'Close':'Back to Coast'}</Button
        >
      </div>{/if}
    {#if !compact}<section
      use:liquidGlass={{ variant: 'clear' }}
      class="controls glass"
      class:audio={audioMode}
      class:has-quality={showQuality}
      aria-label={`Playback controls: ${player.session?.title}`}
    >
      <div class="transport">
        <Button size="icon"
          class={`icon-button ${!audioMode ? 'skip-back' : ''}`}
          disabled={followingHost || audioMode&&sharedMode}
          label={audioMode ? 'Previous track' : 'Back 10 seconds'}
          title={audioMode ? 'Previous track' : 'Back 10 seconds'}
          onclick={() => {if(!preview)audioMode ? advanceMusic(-1) : seek(current - 10);}} icon={audioMode ? 'left' : 'rewind'} iconSize={20} />
        <Button size="icon" class="transport-primary"
          disabled={!!switchingVideo || followingHost&&(!player.paused||partyRoom?.paused||partyRoom?.bufferingPaused)}
          title={followingHost?'Playback is controlled by the host':undefined}
          label={player.paused ? 'Play' : 'Pause'}
          onclick={toggle} icon={player.paused ? 'play' : 'pause'} iconSize={28} />
        <Button size="icon" class="transport-primary" label="Stop playback" title="Stop playback"
          onclick={close} icon="stop" iconSize={28} />
        <Button size="icon"
          class={`icon-button ${!audioMode ? 'skip-forward' : ''}`}
          disabled={followingHost || audioMode&&sharedMode}
          label={audioMode ? 'Next track' : 'Forward 30 seconds'}
          title={audioMode ? 'Next track' : 'Forward 30 seconds'}
          onclick={() => {if(!preview)audioMode ? advanceMusic() : seek(current + 30);}} icon={audioMode ? 'right' : 'forward'} iconSize={20} />
      </div>
      <PlaybackTimeline
        mediaId={sharedMode?undefined:player.session!.mediaId}
        href={audioMode ? `/music/work/${player.session!.mediaId}` : undefined}
        audio={audioMode}
        title={player.session?.title ?? 'Now playing'}
        detail={`${player.session?.detail ?? ''}${partyRoom ? partyHost?' · Synced host':' · Synced member':''}`}
        disabled={followingHost}
        artwork={player.session?.artwork}
        {current}
        {duration}
        onseek={seek}
        bind:scrubbing={engine.scrubbing}
      />
      <Button menu label="Volume" title={player.muted ? 'Unmute' : 'Mute'} pressed={player.muted}
        upward openOnHover primaryAction={() => mutePlayback(!player.muted)}>
        {#snippet trigger()}<Icon
            name={player.muted || volume === 0 ? 'muted' : 'volume'}
            size={21}
          />{/snippet}
        {#snippet children()}
          <div class="volume" data-menu-interactive>
            <input
              type="range"
              data-menu-focus
              class:muted={player.muted}
              min="0"
              max="1"
              step="0.05"
              aria-label="Volume"
              aria-valuetext={`${Math.round(volume * 100)} percent${player.muted ? ', muted' : ''}`}
              value={volume}
              oninput={(event) => {
                engine.volume = event.currentTarget.valueAsNumber;
                if (player.muted) mutePlayback(false);
              }}
            />
          </div>
          {#if audioMode && !sharedMode}
            <div class="menu-divider" role="separator"></div>
            <Button menu label="Advanced options" icon="settings" panel>
              <Button menu label="Current queue" icon="list" upward panel>
                {#each player.audioQueue as entry, index}
                  <Button item selection="radio" checked={index === player.audioIndex} disabled={followingHost||entry.availability !== 'available'} disabledReason={followingHost?'Playback is controlled by the host':entry.availability === 'unknown' ? 'Availability unresolved' : entry.availability !== 'available' ? 'Unavailable' : undefined}
                    onclick={() => { if(preview)return;player.audioIndex = index - 1; void advanceMusic().catch(cause=>engine.error=message(cause)); }}>{entry.title}</Button>
                {:else}
                  <Button item disabled>Queue empty</Button>
                {/each}
              </Button>
              <Button item icon="play" disabled={!!savedQueueRestriction} disabledReason={savedQueueRestriction} onclick={()=>{if(!preview)void playSavedMusicQueue().catch(cause=>engine.error=message(cause));}}>Play saved queue</Button>
            </Button>
          {/if}
        {/snippet}
      </Button>
      {#if !audioMode}
        {#if showQuality}
          <Button menu label="Quality" icon="settings05" panel upward>
            {#if videoQuality}
              <PlaybackQualityMenu section="resolution" info={videoQuality} disabled={qualityDisabled} onchange={quality => changeVideo({ quality })} />
              <PlaybackQualityMenu section="audio-track" info={videoQuality} disabled={qualityDisabled} onchange={quality => changeVideo({ quality })} />
              <div class="menu-divider" role="separator"></div>
            {/if}
            <Button menu label="Advanced options" icon="settings" panel>
              {#if editions.length > 1}
                <Button menu label="Version" icon="film" panel>
                  {#each editions as edition (edition)}<Button item selection="radio"
                    checked={edition === (player.session?.edition ?? '')}
                    disabled={followingHost || !!switchingVideo} disabledReason={followingHost ? 'Playback is controlled by the host' : 'Switching video.'}
                    onclick={() => switchEdition(edition)}>{edition || 'Original'}</Button>{/each}
                </Button>
                {#if videoQuality}<div class="menu-divider" role="separator"></div>{/if}
              {/if}
              {#if videoQuality}
                <PlaybackQualityMenu section="video-advanced" info={videoQuality} disabled={qualityDisabled} onchange={quality => changeVideo({ quality })} />
                <div class="menu-divider" role="separator"></div>
                <PlaybackQualityMenu section="audio-advanced" info={videoQuality} disabled={qualityDisabled} onchange={quality => changeVideo({ quality })} />
              {/if}
            </Button>
          </Button>
        {/if}
        <SubtitleMenu controls={subtitles} {tracks} selected={subtitle} search={subtitleSearch}
          disabled={!tracks.length && !subtitleSearch} onselect={index => { engine.subtitle = index; applySubtitles(); }} />
        <Button size="icon" icon="fullscreen" iconSize={20}
          label="Toggle fullscreen" title="Toggle fullscreen" onclick={fullscreen} />
      {/if}
    </section>{/if}
  </div>
{/if}
{#if subtitles.advanced && subtitleSearch}
  <SubtitleSearchDialog controls={subtitles} title={player.session?.title ?? 'Video'} selected={subtitle} />
{/if}
<Dialog
  open={player.subtitlePrompt && !concealed}
  title="Subtitles"
  onclose={() => {
    if (player.subtitlePrompt) void close();
  }}
  ><div class="stack">
    <p>Choose subtitles for {player.session?.title}.</p>
    <label class="field"
      >Subtitle track<select bind:value={engine.subtitle}
        ><option value={-1}>Off</option>{#each tracks as track}<option value={track.index}
            >{track.label}</option
          >{/each}</select
      ></label
    ><Button
      icon="play"
      onclick={async () => {
        player.subtitlePrompt = false;
        await tick();
        applySubtitles();
      }}>Start playback</Button
    >
  </div></Dialog
>

<style>
  .player {
    visibility: hidden;
    position: absolute;
    inset: 0 auto auto 0;
    width:100%;height:100%;
    background: var(--canvas);
    z-index: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .player.active {
    visibility: visible;
    pointer-events: auto;
    touch-action: manipulation;
  }
  .player.switching video { visibility: hidden; }
  .video-captions {
    position: absolute;
    inset-inline: 5%;
    bottom: max(5%, env(safe-area-inset-bottom));
    display: grid;
    justify-items: center;
    gap: 0.15em;
    color: var(--white);
    font-size: var(--text-2xl);
    line-height: var(--leading-normal);
    text-align: center;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .video-captions > span {
    padding-inline: 0.25em;
    background: color-mix(in srgb, var(--canvas) 78%, transparent);
    border-radius: 0.15em;
  }
  .player.caption-clearance .video-captions { bottom: calc(100px + env(safe-area-inset-bottom)); }
  @media (max-width: 639px) {
    .video-captions { font-size: var(--text-xl); }
    .player.caption-clearance .video-captions { bottom: calc(180px + env(safe-area-inset-bottom)); }
  }
  .playback-chrome {
    position: fixed;
    inset: 0;
    z-index: 90;
    pointer-events: none;
  }
  .playback-chrome > * {
    pointer-events: auto;
    transition:
      opacity var(--motion) var(--ease),
      visibility var(--motion);
  }
  .player video {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  @media (prefers-reduced-motion: no-preference) {
    .player video.animate-crop {
      transition: width var(--motion) var(--ease), height var(--motion) var(--ease), left var(--motion) var(--ease), top var(--motion) var(--ease);
    }
  }
  .player video.positioned {
    /* Tailwind's video max-width:100% would clamp the oversized crop placement. */
    max-width: none;
    object-fit: fill;
  }
  .controls {
    position: absolute;
    bottom: max(16px, env(safe-area-inset-bottom));
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 8px;
    border-radius: 999px;
    padding: 6px 12px;
    height: 56px;
    width: min(760px, calc(100% - 32px));
    color: var(--ink);
  }
  .transport {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: none;
  }
  .controls :global(.icon-button) {
    width: 32px;
    height: 44px;
    border-radius: 10px;
    color: var(--ink);
    transition: transform var(--fast) var(--ease);
  }
  .controls :global(.transport-primary) {
    width: 36px;
  }
  @media (pointer: coarse) {
    .controls :global(.icon-button) {
      width: 44px;
    }
  }
  .controls :global(.icon-button > svg) {
    opacity: 0.7;
    transition: opacity var(--fast);
  }
  .controls :global(.icon-button:is(:hover, :focus-visible) > svg) {
    opacity: 1;
  }
  .controls :global(.icon-button:is(:hover, :focus-visible)) {
    background: transparent;
    color: var(--ink);
    transform: scale(1.08);
  }
  .postplay {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 30px;
    border-radius: 12px;
    display: grid;
    justify-items: center;
    gap: 20px;
    text-align: center;
    width: min(480px, calc(100% - 40px));
  }
  .volume {
    display: flex;
    align-items: center;
    min-height: calc(var(--menu-icon-size) + 2 * var(--menu-item-inset));
    padding-inline: var(--menu-item-inset);
  }
  .volume input {
    flex: 1;
    min-width: 0;
    accent-color: var(--ink);
  }
  .volume input.muted { accent-color: var(--muted); opacity: .55; }
  .chrome-hidden > * {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  @media (max-width: 639px) {
    .controls {
      gap: 2px;
      padding-inline: 12px;
      width: calc(100% - 24px);
      bottom: calc(76px + env(safe-area-inset-bottom));
    }
    .controls:not(.audio) {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      justify-items: center;
      gap: 4px;
      height: auto;
      padding: 12px;
      border-radius: 24px;
    }
    .controls.has-quality { grid-template-columns: repeat(6, minmax(0, 1fr)); }
    .controls:not(.audio) :global(.now-playing) {
      grid-column: 1 / -1;
      grid-row: 1;
      justify-self: stretch;
      margin-inline: 0;
    }
    .controls:not(.audio) .transport { grid-column: span 2; gap: 0; }
    .controls :global(.skip-back),
    .controls :global(.skip-forward) { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    .controls :global(.icon-button),
    .controls :global(.icon-button > svg) {
      transition: none;
    }
  }
  @media (max-width: 479px) {
    .controls.audio {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 44px;
      justify-content: space-between;
      gap: 8px;
      height: auto;
      padding: 12px;
      border-radius: 24px;
    }
    .controls.audio :global(.now-playing) {
      grid-column: 1 / -1;
      grid-row: 1;
      margin-inline: 0;
    }
  }
</style>
