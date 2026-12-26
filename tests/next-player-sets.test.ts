import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { PlaybackQualityInfo } from '#lib/playback/quality.js';
import { keepSubtitleSize, keepSubtitleTimes, keptSubtitleSize, keptSubtitleTimes, shiftCues, timing, withSubtitleTime } from '#lib/playback/subtitle-fit.js';
import { keepVolume, keptVolume } from '#lib/playback/volume.js';
import { changed, choicesFor, delaySays } from '../src/next/player/sets';

const info = (more: Partial<PlaybackQualityInfo> = {}): PlaybackQualityInfo => ({
  mode: 'direct', height: 1080, bitrate: 12_000_000, bitrateLimit: 20_000_000, allowTranscode: true, videoCodecs: ['h264'], audioCodecs: ['aac', 'eac3'],
  audioTracks: [{ index: 1, label: 'English', channels: 6, default: true }, { index: 2, label: 'Dutch', channels: 2 }], audioIndex: 1, selection: {}, ...more,
});
const values = (...of: Parameters<typeof choicesFor>) => choicesFor(...of).map(({ value }) => value);

describe('what a film can be set to', () => {
  test('starts with what Coast picks, and leaves out what can’t be', () => {
    expect(values(info(), 'maxHeight')).toEqual([undefined, 480, 720, 1080]);
    expect(Math.max(...(values(info(), 'maxBitrate').slice(1) as number[]))).toBe(20_000_000);
    expect(values(info(), 'mode')).toEqual([undefined, 'direct', 'transcode']);
    expect(values(info(), 'videoCodec')).toEqual([undefined, 'h264']);
    expect(values(info(), 'audioCodec')).toEqual([undefined, 'aac', 'eac3']);
  });
  test('has no more channels than the track that is heard', () => {
    expect(values(info(), 'audioChannels')).toEqual([undefined, 1, 2, 6]);
    expect(values(info({ selection: { audioTrack: 2 } }), 'audioChannels')).toEqual([undefined, 1, 2]);
  });
  test('a server that converts nothing leaves only what the file does by itself', () => {
    const still = info({ allowTranscode: false });
    for (const kind of ['maxHeight', 'videoCodec', 'audioChannels', 'audioCodec'] as const) expect(values(still, kind)).toEqual([undefined]);
    expect(values(still, 'mode')).toEqual([undefined, 'direct']);
    expect(values(still, 'maxBitrate')).toEqual([undefined, 15_000_000, 20_000_000]);
    expect(values(still, 'audioTrack')).toEqual([undefined, 1, 2]);
  });
  test('what can’t play by itself can’t be told to', () => {
    expect(values(info({ mode: 'transcode' }), 'mode')).toEqual([undefined, 'transcode']);
    // Converted only because someone asked for it, it could.
    expect(values(info({ mode: 'transcode', selection: { maxHeight: 720 } }), 'mode')).toEqual([undefined, 'direct', 'transcode']);
  });
  test('what is chosen stays in the list', () => expect(values(info({ allowTranscode: false, selection: { videoCodec: 'hevc' } }), 'videoCodec')).toEqual([undefined, 'hevc']));
  test('changes one thing, and nothing when it is that already', () => {
    expect(changed({ maxHeight: 720 }, 'audioCodec', 'aac')).toEqual({ maxHeight: 720, audioCodec: 'aac' });
    expect(changed({ maxHeight: 720 }, 'maxHeight', 720)).toBeUndefined();
    expect(changed({}, 'maxHeight', undefined)).toBeUndefined();
  });
  test('never converting lets go of what needs it', () =>
    expect(changed({ maxHeight: 720, audioCodec: 'aac', maxBitrate: 8_000_000, audioTrack: 2 }, 'mode', 'direct')).toEqual({ mode: 'direct', maxBitrate: 8_000_000, audioTrack: 2 }));
});

describe('kept on the device', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  beforeEach(() => {
    const kept = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) } });
  });
  afterEach(() => { if (before) Object.defineProperty(globalThis, 'localStorage', before); else Reflect.deleteProperty(globalThis, 'localStorage'); });

  test('how loud it was, and never silence', () => {
    expect(keptVolume()).toBe(1);
    keepVolume(0.4); keepVolume(0); keepVolume(Number.NaN);
    expect(keptVolume()).toBe(0.4);
    localStorage.setItem('coast:volume', 'loud');
    expect(keptVolume()).toBe(1);
  });
  test('how large subtitles are', () => {
    expect(keptSubtitleSize()).toBe('normal');
    keepSubtitleSize('large');
    expect(keptSubtitleSize()).toBe('large');
    localStorage.setItem('coast:subtitle-size', 'huge');
    expect(keptSubtitleSize()).toBe('normal');
  });
  test('the timing of each file, until it is on time again', () => {
    keepSubtitleTimes(withSubtitleTime(withSubtitleTime([], 'a', 0.5), 'b', -999));
    expect(keptSubtitleTimes()).toEqual([['a', 0.5], ['b', -timing.most]]);
    expect(withSubtitleTime(keptSubtitleTimes(), 'a', 0)).toEqual([['b', -timing.most]]);
    localStorage.setItem('coast:subtitle-times', '{"a":1}');
    expect(keptSubtitleTimes()).toEqual([]);
  });
  test('the oldest timings go first', () => {
    let times: ReturnType<typeof keptSubtitleTimes> = [];
    for (let n = 0; n < 60; n += 1) times = withSubtitleTime(times, String(n), 1);
    expect(times).toHaveLength(50);
    expect(times[0]![0]).toBe('10');
  });
  test('no room to keep anything breaks nothing', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new Error('denied'); } });
    keepVolume(0.5); keepSubtitleSize('small'); keepSubtitleTimes([['a', 1]]);
    expect([keptVolume(), keptSubtitleSize(), keptSubtitleTimes()]).toEqual([1, 'normal', []]);
  });
});

describe('the timing of subtitles', () => {
  test('counts from how a line was written', () => {
    const cues = [{ startTime: 1, endTime: 2 }, { startTime: 3, endTime: 4 }];
    shiftCues(cues, 0.5); shiftCues(cues, 0.75);
    expect(cues).toEqual([{ startTime: 1.75, endTime: 2.75 }, { startTime: 3.75, endTime: 4.75 }]);
    shiftCues(cues, 0);
    expect(cues).toEqual([{ startTime: 1, endTime: 2 }, { startTime: 3, endTime: 4 }]);
  });
  test('moves every line of a list that sorts itself', () => {
    // As a browser's list of them does.
    const cues = Array.from({ length: 5 }, (_, n) => { let at = n; return { get startTime() { return at; }, set startTime(to) { at = to; cues.sort((a, b) => a.startTime - b.startTime); }, endTime: n + 1 }; });
    shiftCues(cues, 3);
    expect(cues.map(({ startTime }) => startTime)).toEqual([3, 4, 5, 6, 7]);
  });
  test('in words', () => expect([0, 0.25, -1.5].map(delaySays)).toEqual(['On time', '0.25 s later', '1.5 s earlier']));
});
