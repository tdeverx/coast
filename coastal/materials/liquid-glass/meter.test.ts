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
		pending: [{ buffer: {}, sync: { reached: true }, ids: [7], at: performance.now() }]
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

test('as a frame starts it is picked up however long the last picture took, and nothing is asked', async () => {
	meter.leave();
	expect(meter.collect(true)).toEqual([]);
	await Bun.sleep(20);
	fences[0].reached = true;
	expect(meter.collect(true)).toHaveLength(1);
	expect([read, fences.length]).toEqual([1, 1]);
});
