import type { BrowserCapabilities, PlaybackPolicy, PlaybackSource } from '#lib/providers/contracts.js';
import { defaultAudioTrack, remuxStreamPath, requiresQualityEncoding, qualitySourceAllowed, type PlaybackQuality } from './quality';
export interface PlaybackPlan {
  source: PlaybackSource;
  mode: 'direct' | 'relay' | 'transcode';
  useHls: boolean;
  maxBitrate: number;
}
/** Keep source selection consistent within one server and across connected servers. */
export function comparePlaybackPlans(a: PlaybackPlan, b: PlaybackPlan) {
  return (
    Number(a.mode === 'transcode') - Number(b.mode === 'transcode') ||
    (b.source.bitrate || 0) - (a.source.bitrate || 0)
  );
}
/** Pure planner: every returned source has passed both policy and browser checks. */
export function planPlayback(
  sources: PlaybackSource[],
  browser: BrowserCapabilities,
  policy: PlaybackPolicy,
  sourceId?: string,
  mediaType: 'audio' | 'video' = 'video',
  quality?: PlaybackQuality
): PlaybackPlan {
  const maximum = Math.min(policy.maxBitrate, browser.maxBitrate || Infinity);
  const choices = sources
    .filter((s) => (!sourceId || s.id === sourceId) && qualitySourceAllowed(s, quality))
    .map((source): PlaybackPlan | null => {
      const video = source.streams.find((s) => s.type === 'Video');
      const audio = quality?.audioTrack === undefined ? defaultAudioTrack(source.streams) :
        source.streams.find(s => s.type === 'Audio' && s.index === quality.audioTrack);
      const streamsCompatible =
        (mediaType==='audio' ? !video : !!video?.codec && browser.videoCodecs.includes(video.codec.toLowerCase())) &&
        (!audio || (!!audio.codec && browser.audioCodecs.includes(audio.codec.toLowerCase()))) &&
        (!source.bitrate || source.bitrate <= maximum) &&
        (!browser.maxWidth || !video?.width || video.width <= browser.maxWidth);
      const compatible = !!source.container && browser.containers.includes(source.container.toLowerCase()) && streamsCompatible;
      const remuxCompatible = streamsCompatible && (!video || ['h264','hevc'].includes(video.codec?.toLowerCase() ?? '')) &&
        (!audio || ['aac','mp3','ac3','eac3'].includes(audio.codec?.toLowerCase() ?? ''));
      if (source.directPlay && compatible && quality?.audioTrack === undefined && !requiresQualityEncoding(quality) && (!quality?.maxBitrate || !!source.bitrate))
        return {
          source,
          mode: policy.delivery === 'relay-only' ? 'relay' : 'direct',
          useHls: false,
          maxBitrate: maximum,
        };
      // Track selection needs remuxing on browsers without native audio-track selection.
      // Explicit copy codecs keep Direct mode and the no-transcoding policy lossless.
      if (quality?.audioTrack !== undefined && (source.directStream || source.transcoding) && source.transcodingUrl && remuxCompatible && !requiresQualityEncoding(quality) &&
          (!quality?.maxBitrate || !!source.bitrate) && (browser.nativeHls || browser.hlsJs))
        return { source: { ...source, transcodingUrl: remuxStreamPath(source.transcodingUrl) }, mode: 'relay', useHls: true, maxBitrate: maximum };
      if (
        policy.allowTranscoding && quality?.mode !== 'direct' &&
        source.transcoding &&
        source.transcodingUrl &&
        (browser.nativeHls || browser.hlsJs)
      )
        return { source, mode: 'transcode', useHls: true, maxBitrate: maximum };
      return null;
    })
    .filter((p): p is PlaybackPlan => !!p)
    .sort(comparePlaybackPlans);
  if (!choices.length)
    throw new Error(
      'No playback source is compatible with this device and the administrator playback policy.'
    );
  return choices[0];
}
