import { expect, test } from 'bun:test';
import { cardsHeld, closeCard, dropTexture, emptyCard, holdTexture, onGlassStop, openCard, tellStop, type GlassStop } from './vendor/scene/cards';

const card = () => ({}) as WebGL2RenderingContext, texture = () => ({}) as WebGLTexture;

test('what is on every card is counted until it is let go of', () => {
	const one = card(), two = card(), wall = texture();
	openCard(one); openCard(two);
	holdTexture(one, wall, 100, 50); holdTexture(two, texture(), 10, 10);
	expect(cardsHeld()).toEqual({ cards: 2, bytes: 20400 });
	dropTexture(one, wall); expect(cardsHeld()).toEqual({ cards: 2, bytes: 400 });
	emptyCard(two); expect(cardsHeld()).toEqual({ cards: 2, bytes: 0 });
	closeCard(one); closeCard(two); expect(cardsHeld()).toEqual({ cards: 0, bytes: 0 });
	holdTexture(one, wall, 100, 50); expect(cardsHeld().bytes).toBe(0);
});

test('everyone who listens hears why glass stopped, until they no longer do', () => {
	const heard: GlassStop[] = [], stop = { why: 'taken', cards: 1, bytes: 4, stood: 1000 } as const;
	const deaf = onGlassStop((one) => heard.push(one));
	tellStop(stop); deaf(); tellStop(stop);
	expect(heard).toEqual([stop]);
});
