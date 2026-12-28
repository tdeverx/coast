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

test('a picture our own server sent the browser elsewhere for is asked for again in a way it may be read', async () => {
  class Picture {
    crossOrigin: string | null = null; src = ''; naturalWidth = 1; naturalHeight = 1; decoding = '';
    get currentSrc() { return this.src; }
    // What the page showed before is still there without word of who may read it.
    async decode() { if (this.crossOrigin !== null && refuses.has(this.src)) throw new Error('refused'); }
  }
  const refuses = new Set<string>(), asked: string[] = [];
  let answers = true, probed: Picture | undefined;
  const before = { OffscreenCanvas: globalThis.OffscreenCanvas, createImageBitmap: globalThis.createImageBitmap, HTMLVideoElement: globalThis.HTMLVideoElement, HTMLImageElement: globalThis.HTMLImageElement, HTMLCanvasElement: globalThis.HTMLCanvasElement, Image: globalThis.Image, fetch: globalThis.fetch, location: globalThis.location };
  const address = { made: URL.createObjectURL, let: URL.revokeObjectURL };
  Object.assign(globalThis, {
    location: { href: 'https://coast.test/', origin: 'https://coast.test' }, Image: Picture,
    HTMLImageElement: Picture, HTMLVideoElement: class {}, HTMLCanvasElement: class {},
    createImageBitmap: async (of: Picture) => ({ of, close() {} }),
    fetch: async (src: string, how: RequestInit) => { asked.push(`${how.cache} ${src}`); return { ok: answers, blob: async () => new Blob() }; },
    OffscreenCanvas: class { getContext() { return { clearRect() {}, drawImage(one: { of: Picture }) { probed = one.of; }, getImageData() { if (probed?.crossOrigin === null && /away/.test(probed.src)) throw new Error('tainted'); } }; } },
  });
  Object.assign(URL, { createObjectURL: () => 'blob:copy', revokeObjectURL() {} });
  const shown = (src: string) => Object.assign(new Picture(), { src }) as unknown as HTMLImageElement;
  try {
    const { bitmapOf, imageReadable } = await import('./vendor/capture/media');
    const own = shown('/art/own.jpg'), of = async (one: HTMLImageElement) => ((await bitmapOf(one, 1, 1)) as unknown as { of: Picture } | null)?.of;
    expect(await of(own) as unknown).toBe(own);
    const away = shown('/art/away.jpg');
    expect(imageReadable(away, away.src)).toBe(true);
    expect(await of(away)).toMatchObject({ src: '/art/away.jpg', crossOrigin: 'anonymous' });
    expect(imageReadable(away, away.src)).toBe(false);
    expect(asked).toEqual([]);
    refuses.add('/art/away-kept.jpg');
    expect(await of(shown('/art/away-kept.jpg'))).toMatchObject({ src: 'blob:copy' });
    expect(asked).toEqual(['reload /art/away-kept.jpg']);
    refuses.add('/art/away-closed.jpg'); answers = false;
    expect(await of(shown('/art/away-closed.jpg'))).toBeUndefined();
  } finally { Object.assign(globalThis, before); URL.createObjectURL = address.made; URL.revokeObjectURL = address.let; }
});
