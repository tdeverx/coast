import { expect, test } from 'bun:test';
import { together } from './together';

const node = (parentElement: Element | null = null) => ({ parentElement }) as unknown as Element;

test('what came together is read in one go, from the inside out, and what left is not', async () => {
	const said: string[] = [];
	const outer = node(), inner = node(node(outer)), other = node();
	together(outer, () => said.push('outer'));
	together(inner, () => said.push('inner'));
	together(other, () => said.push('other'));
	together(node(), () => said.push('gone'))();
	expect(said).toEqual([]);
	await Promise.resolve();
	expect(said).toEqual(['inner', 'other', 'outer']);
});
