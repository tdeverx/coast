import { beforeEach, expect, mock, test } from 'bun:test';

mock.module('./vendor/render/shaders/fullscreen.vert.glsl?raw', () => ({ default: '' }));
mock.module('./vendor/render/shaders/measure.frag.glsl?raw', () => ({ default: '' }));
const { BackdropMeter } = await import('./vendor/render/measure');

// A card where a fence is reached when we say so. The result itself has long been there.
type Fence = { reached: boolean };
let fences: Fence[], read: number, meter: InstanceType<typeof BackdropMeter>;
const card = {
	SIGNALED: 1, isContextLost: () => false, bindBuffer() {}, flush() {}, deleteSync() {},
	getBufferSubData: () => { read++; },
	getSyncParameter: (sync: Fence) => Number(sync.reached),
	fenceSync: () => { const one = { reached: false }; fences.push(one); return one; }
};
beforeEach(() => {
	fences = []; read = 0;
	meter = Object.assign(Object.create(BackdropMeter.prototype), {
		gl: card, waiting: new Map(), lost: new Set(), idle: [], bytes: new Uint8Array(256), scout: null, ids: [],
		pending: [{ buffer: {}, sync: { reached: true }, ids: [7], at: performance.now(), aside: null }]
	});
});

test('a result is only picked up once something sent ahead came straight back', () => {
	expect(meter.collect()).toEqual([]);
	expect(meter.collect()).toEqual([]);
	expect([read, fences.length]).toEqual([0, 1]);
	fences[0].reached = true;
	expect(meter.collect()).toHaveLength(1);
	expect(read).toBe(1);
});

test('one that took long found a queue, so another goes', async () => {
	meter.collect();
	await Bun.sleep(20);
	fences[0].reached = true;
	expect(meter.collect()).toEqual([]);
	expect([read, fences.length]).toEqual([0, 2]);
});

test('after another picture went to the card it is asked again', () => {
	meter.collect();
	fences[0].reached = true;
	meter.sent();
	expect(meter.collect()).toEqual([]);
	expect(read).toBe(0);
});

test('in Firefox a worker reads it: nothing asks the card, and the fourth number comes from its own row', () => {
	const rows = new Uint8ClampedArray(512);
	rows.set([204, 204, 204, 255]);
	rows.set([51, 102, 153, 255], 256);
	let landed: Uint8ClampedArray | undefined;
	Object.assign(meter, {
		aside: { take: () => landed },
		pending: [{ buffer: {}, sync: null, ids: [7], at: performance.now(), aside: 1 }]
	});
	expect(meter.collect()).toEqual([]);
	landed = rows;
	expect(meter.collect()).toEqual([{ id: 7, luma: 0.2, contrast: 0.4, bright: 0.6, detail: 0.8 }]);
	expect([read, fences.length]).toEqual([0, 0]);
});
