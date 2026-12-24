import { afterEach, beforeEach, expect, test } from 'bun:test';
import { createPacer, type Pacer } from './vendor/scene/pacer';

// A screen made by hand: `picture` runs what the browser runs for one picture, then the messages that come after it.
const real = { document: globalThis.document, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame, channel: globalThis.MessageChannel };
let asked: Map<number, FrameRequestCallback>;
let told: (() => void)[];
let hidden: boolean;
let clock: number;
let seen: () => void;
let drawn: number;
let dirty: boolean;
let pacer: Pacer;

const picture = (after?: () => void) => {
	clock += 1000 / 60;
	const now = [...asked.values()];
	asked.clear();
	for (const run of now) run(clock);
	after?.();
	for (const tell of told.splice(0)) tell();
};
const change = () => {
	dirty = true;
	pacer.wake();
	pacer.drawWithPage();
};

beforeEach(() => {
	asked = new Map();
	told = [];
	hidden = false;
	clock = performance.now();
	drawn = 0;
	dirty = false;
	let id = 0;
	Object.assign(globalThis, {
		document: {
			get visibilityState() { return hidden ? 'hidden' : 'visible'; },
			get timeline() { return { currentTime: clock }; },
			scrollingElement: null,
			documentElement: {},
			addEventListener: (_: string, act: () => void) => { seen = act; },
			removeEventListener: () => {}
		},
		requestAnimationFrame: (run: FrameRequestCallback) => { asked.set(++id, run); return id; },
		cancelAnimationFrame: (gone: number) => asked.delete(gone),
		MessageChannel: class {
			port1 = { onmessage: null as (() => void) | null, close() {} };
			port2 = { postMessage: () => told.push(() => this.port1.onmessage?.()) };
		}
	});
	pacer = createPacer({
		gesture: false,
		telemetry: { tick() {} } as never,
		sample() {},
		wants: () => ({ draw: dirty, awake: true }),
		inFlight: () => 0,
		draw: () => { drawn++; dirty = false; return true; },
		step() {},
		park() {}
	});
	pacer.wake();
	picture();
	drawn = 0;
});
afterEach(() => {
	pacer.destroy();
	Object.assign(globalThis, { document: real.document, requestAnimationFrame: real.raf, cancelAnimationFrame: real.caf, MessageChannel: real.channel });
});

test('what changes before a picture is drawn once, with it', () => {
	change(); change(); change();
	expect(drawn).toBe(0);
	picture();
	expect(drawn).toBe(1);
});

test('what changes after the draw, while the same picture is made, is drawn in it', () => {
	change();
	picture(() => { change(); expect(drawn).toBe(2); });
	picture();
	expect(drawn).toBe(2);
});

test('the first change after a rest is drawn at once, for its picture may be under way', () => {
	hidden = true; seen();
	hidden = false; seen();
	change();
	expect(drawn).toBe(1);
});

test('a hidden page draws nothing, and draws what it owes once when it is back', () => {
	change();
	hidden = true; seen();
	for (let i = 0; i < 50; i++) change();
	expect([drawn, asked.size]).toEqual([0, 0]);
	hidden = false; seen();
	expect(asked.size).toBe(1);
	picture();
	expect(drawn).toBe(1);
});
