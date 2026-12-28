import { afterEach, beforeEach, expect, jest, test } from 'bun:test';
import { createReturns } from './vendor/scene/returns';

const before = globalThis.document;
let hidden = false, heard: (() => void)[] = [];
beforeEach(() => {
	hidden = false; heard = []; jest.useFakeTimers();
	globalThis.document = { get hidden() { return hidden; }, addEventListener: (_: string, tell: () => void) => heard.push(tell), removeEventListener: () => { heard = []; } } as unknown as Document;
});
afterEach(() => { jest.useRealTimers(); globalThis.document = before; });
const made = (possible = () => true) => { let starts = 0; const returns = createReturns({ possible, start: () => { starts += 1; } }); return { returns, starts: () => starts }; };

test('glass that stopped is started again, and each time in a row later', () => {
	const { returns, starts } = made();
	returns.failed(); jest.advanceTimersByTime(499); expect(starts()).toBe(0);
	jest.advanceTimersByTime(1); expect(starts()).toBe(1);
	returns.failed(); jest.advanceTimersByTime(999); expect(starts()).toBe(1);
	jest.advanceTimersByTime(1); expect(starts()).toBe(2);
	for (let i = 0; i < 20; i++) returns.failed();
	jest.advanceTimersByTime(60000); expect(starts()).toBe(3);
});

test('a browser that gives no graphics card is asked until it does', () => {
	let gives = false; const { returns, starts } = made(() => gives);
	returns.failed(); jest.advanceTimersByTime(115000); expect(starts()).toBe(0);
	gives = true; jest.advanceTimersByTime(5000); expect(starts()).toBe(1);
	jest.advanceTimersByTime(60000); expect(starts()).toBe(1);
});

test('nothing starts while nobody looks, and at once when somebody does', () => {
	hidden = true; const { returns, starts } = made();
	returns.failed(); jest.advanceTimersByTime(60000); expect(starts()).toBe(0);
	hidden = false; heard.forEach((tell) => tell()); expect(starts()).toBe(1);
	heard.forEach((tell) => tell()); expect(starts()).toBe(1);
});

test('one that is gone starts nothing', () => {
	const { returns, starts } = made();
	returns.failed(); returns.stop(); jest.advanceTimersByTime(60000); expect(starts()).toBe(0);
	returns.failed(); jest.advanceTimersByTime(60000); expect(starts()).toBe(0);
});

test('a browser that never gives one is asked once a minute in the end', () => {
	let asks = 0; const { returns } = made(() => { asks += 1; return false; });
	returns.failed(); jest.advanceTimersByTime(180000); expect(asks).toBeGreaterThan(30);
	const by = asks; jest.advanceTimersByTime(600000); expect(asks - by).toBeLessThanOrEqual(10);
});
