import { expect, test } from 'bun:test';
import { coming, EMPTY, expand, intersect, type Box } from './vendor/render/rect';

// A blur 900 by 800 that hangs over the bottom of the screen: 300 of it was in sight, now 340 is.
const whole: Box = [0, 0, 900, 800];
const near = (sight: Box) => intersect(expand(sight, 256), whole);

test('only what comes into sight is drawn, with room for the next frames', () => {
	const sight: Box = [0, 0, 900, 340];
	expect(coming([0, 0, 900, 300], sight, near(sight))).toEqual([0, 300, 900, 596]);
});

test('what leaves over the top asks for nothing', () => {
	const sight: Box = [0, 440, 900, 800];
	expect(coming([0, 400, 900, 800], sight, near(sight))).toEqual(EMPTY);
});

test('what comes back over the top is drawn from there', () => {
	const sight: Box = [0, 360, 900, 800];
	expect(coming([0, 400, 900, 800], sight, near(sight))).toEqual([0, 104, 900, 400]);
});

test('sideways it goes the same way', () => {
	const sight: Box = [0, 0, 500, 800];
	expect(coming([0, 0, 460, 800], sight, near(sight))).toEqual([460, 0, 756, 800]);
});

test('after a jump, all that is in sight is drawn', () => {
	const sight: Box = [0, 0, 900, 340];
	expect(coming(EMPTY, sight, near(sight))).toEqual(near(sight));
});
