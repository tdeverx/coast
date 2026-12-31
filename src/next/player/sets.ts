// What a film can be set to while it plays: which choices there are for this film, on this device, as this server allows it. No looks in here.
// What can't be chosen is left out. What is chosen already stays, whatever changed since.
import { audioChannelCounts, bitrateOptions, requiresQualityEncoding, videoHeights, type AudioEncoding, type PlaybackQuality, type PlaybackQualityInfo, type VideoEncoding } from '#lib/playback/quality.js';

export type Choice<K extends keyof PlaybackQuality = keyof PlaybackQuality> = { value: PlaybackQuality[K]; label: string };

const mbps = (rate: number) => `${rate / 1_000_000} Mbps`;
const pictures: Record<VideoEncoding, string> = { h264: 'H.264', hevc: 'H.265 (HEVC)' };
const sounds: Record<AudioEncoding, string> = { aac: 'AAC', ac3: 'Dolby Digital', eac3: 'Dolby Digital Plus' };
const channels: Record<(typeof audioChannelCounts)[number], string> = { 1: 'Mono', 2: 'Stereo', 6: '5.1 surround', 8: '7.1 surround' };

/** The track that is heard: the chosen one, or the one that plays by itself. */
const heard = ({ audioTracks, audioIndex, selection }: PlaybackQualityInfo) => audioTracks.find(({ index }) => index === (selection.audioTrack ?? audioIndex)) ?? audioTracks.find((track) => track.default) ?? audioTracks[0];

/** Coast lowers a line that is too slow in a party to a rate of its own, and that one stands among the others. */
const bitratesWith = (own?: number) => (!own || bitrateOptions.includes(own) ? bitrateOptions : [...bitrateOptions, own].sort((a, b) => a - b));
/** Every choice of one kind, the automatic one first. Only that one means there is nothing to choose. */
export function choicesFor<K extends keyof PlaybackQuality>(info: PlaybackQualityInfo, kind: K): Choice<K>[] {
  const { selection, allowTranscode, height, bitrate, bitrateLimit } = info, converts = allowTranscode && selection.mode !== 'direct';
  const offer = <T extends PlaybackQuality[K]>(all: readonly T[], label: (value: T) => string, may: (value: T) => boolean): Choice<K>[] =>
    [{ value: undefined, label: 'Automatic' }, ...all.filter((value) => may(value) || value === selection[kind]).map((value) => ({ value, label: label(value) }))];
  const all: { [Kind in keyof Required<PlaybackQuality>]: () => Choice<any>[] } = {
    maxHeight: () => offer(videoHeights as never, (value) => `${value}p`, (value) => converts && (!height || Number(value) <= height)),
    // Less than it has by itself needs Coast to convert it.
    maxBitrate: () => offer(bitratesWith(selection.maxBitrate) as never, (value) => mbps(Number(value)), (value) => Number(value) <= bitrateLimit && (converts || (!!bitrate && Number(value) >= bitrate))),
    mode: () => offer(['direct', 'transcode'] as never, (value) => (value === 'direct' ? 'Never' : 'Always'), (value) => (value === 'direct' ? info.mode !== 'transcode' || requiresQualityEncoding(selection) : allowTranscode)),
    videoCodec: () => offer(Object.keys(pictures) as never, (value) => pictures[value as VideoEncoding], (value) => converts && info.videoCodecs.includes(value as VideoEncoding)),
    audioTrack: () => offer(info.audioTracks.map(({ index }) => index) as never, (value) => info.audioTracks.find(({ index }) => index === value)!.label, () => true),
    audioChannels: () => offer(audioChannelCounts as never, (value) => channels[value as keyof typeof channels], (value) => { const most = heard(info)?.channels; return converts && (most === undefined || Number(value) <= most); }),
    audioCodec: () => offer(Object.keys(sounds) as never, (value) => sounds[value as AudioEncoding], (value) => converts && info.audioCodecs.includes(value as AudioEncoding)),
  };
  return all[kind]();
}
/** What it is set to with this one changed. Nothing when it is that already, so the film is not started over for it. */
export function changed<K extends keyof PlaybackQuality>(selection: PlaybackQuality, kind: K, value: PlaybackQuality[K]): PlaybackQuality | undefined {
  if (selection[kind] === value) return;
  // Never converted, nothing that needs converting can stay.
  const kept = kind === 'mode' && value === 'direct' ? { maxBitrate: selection.maxBitrate, audioTrack: selection.audioTrack } : selection;
  return { ...kept, [kind]: value };
}
/** The timing of subtitles in words. */
export const delaySays = (seconds: number) => (seconds ? `${Math.abs(seconds)} s ${seconds > 0 ? 'later' : 'earlier'}` : 'On time');
