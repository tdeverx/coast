import { expect, test } from 'bun:test';
import { filled } from './crop';

const video = { width: 1920, height: 1080 }, wide = { x: 0, y: 140, width: 1920, height: 800 };
/** Where the film itself ends up. */
const film = (room: { width: number; height: number }, part = wide) => {
  const at = filled(video, room, part)!, scale = at.width / video.width;
  return { left: at.left + part.x * scale, top: at.top + part.y * scale, right: at.left + (part.x + part.width) * scale, bottom: at.top + (part.y + part.height) * scale };
};

test('the film fills the room and its bars are outside it', () => {
  for (const room of [{ width: 1440, height: 648 }, { width: 390, height: 520 }, { width: 2560, height: 700 }]) {
    const at = film(room);
    expect(at.left).toBeLessThanOrEqual(0.001);
    expect(at.top).toBeLessThanOrEqual(0.001);
    expect(at.right).toBeGreaterThanOrEqual(room.width - 0.001);
    expect(at.bottom).toBeGreaterThanOrEqual(room.height - 0.001);
  }
});

test('nothing is stretched', () => {
  const at = filled(video, { width: 390, height: 520 }, wide)!;
  expect(at.width / at.height).toBeCloseTo(16 / 9);
});

test('a part that cannot be right counts as none', () => {
  const room = { width: 1440, height: 648 }, whole = filled(video, room);
  for (const part of [{ ...wide, height: 0 }, { ...wide, y: 400 }, { ...wide, x: -2 }, { ...wide, width: NaN }]) expect(filled(video, room, part)).toEqual(whole);
});

test('until both sizes are known there is no place', () => {
  expect(filled({ width: 0, height: 0 }, { width: 10, height: 10 })).toBeUndefined();
  expect(filled(video, { width: 0, height: 10 })).toBeUndefined();
});

test('one measured in shares, or at another size, is the same part', () => {
  const room = { width: 640, height: 360 }, at = filled(video, room, wide)!;
  const shares = filled(video, room, { x: wide.x / video.width, y: wide.y / video.height, width: wide.width / video.width, height: wide.height / video.height, of: { width: 1, height: 1 } })!;
  for (const side of ['width', 'height', 'left', 'top'] as const) expect(shares[side]).toBeCloseTo(at[side]);
});
