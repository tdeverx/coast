import { expect, test } from 'bun:test';

test('a video that may not be read is asked once for each source', async () => {
  class Video { currentSrc = 'data:video/mp4;base64,AAAA'; src = ''; srcObject = null; crossOrigin = null; }
  let asked = 0;
  const before = { OffscreenCanvas: globalThis.OffscreenCanvas, createImageBitmap: globalThis.createImageBitmap, HTMLVideoElement: globalThis.HTMLVideoElement, HTMLImageElement: globalThis.HTMLImageElement, HTMLCanvasElement: globalThis.HTMLCanvasElement };
  Object.assign(globalThis, {
    HTMLVideoElement: Video, HTMLImageElement: class {}, HTMLCanvasElement: class {},
    createImageBitmap: async () => ({ close() {} }),
    OffscreenCanvas: class { width = 1; height = 1; transferToImageBitmap() { return { close() {} }; } getContext() { return { clearRect() {}, drawImage() {}, getImageData() { asked += 1; throw new Error('tainted'); } }; } },
  });
  try {
    const { bitmapOf, videoReadable } = await import('./vendor/capture/media');
    const video = new Video() as unknown as HTMLVideoElement;
    expect(videoReadable(video)).toBe(true);
    expect(await bitmapOf(video, 1, 1)).toBeNull();
    expect(asked).toBe(1);
    expect(videoReadable(video)).toBe(false);
    // Another trailer in the same element is asked again.
    Object.assign(video, { currentSrc: 'blob:other' });
    expect(videoReadable(video)).toBe(true);
  } finally { Object.assign(globalThis, before); }
});
