import { expect, test } from 'bun:test';
import { streamPresentation } from '../src/lib/providers/jellyfin/streams';

const streams = [{ Type: 'Video', Index: 0, BitRate: 18_000_000 }, { Type: 'Audio', Index: 1, BitRate: 640_000 }, { Type: 'Audio', Index: 2, BitRate: 3_000_000 }];
const of = (method: string, more: object = {}, made?: number) => streamPresentation({ Id: 'one', NowPlayingItem: { Id: 'film', MediaStreams: streams }, PlayState: { IsPaused: false, PlayMethod: method, ...more }, ...(made && { TranscodingInfo: { Bitrate: made } }) })!.bitrate;

test('what a stream takes is what it is converted at, or its picture and the sound that plays', () => {
  expect(of('Transcode', {}, 4_200_000)).toBe(4.2);
  expect(of('DirectPlay', { AudioStreamIndex: 2 })).toBe(21);
  expect(of('DirectPlay')).toBe(18.6);
});
test('it says nothing where the server does not', () => {
  expect(of('Transcode')).toBeNull();
  expect(streamPresentation({ Id: 'one', NowPlayingItem: { Id: 'film' } })!.bitrate).toBeNull();
});
