import {expect, test} from 'bun:test';
import {compile} from 'svelte/compiler';
import {render} from 'svelte/server';
import {componentScript, eraseTypeScript, moduleUrl} from './fixtures/ui-script';

const filename = 'src/lib/ui/components/CardBackground.svelte';
const source = await Bun.file(filename).text();
const compiled = compile(source, {filename, generate:'server'});
const server = compiled.js.code
  .replaceAll('svelte/internal/server', import.meta.resolve('svelte/internal/server'));
const {default: Background} = await import(moduleUrl(server));
const script = (await componentScript(filename)).replace('$props()', '{}');
const {reveal} = await import(moduleUrl(eraseTypeScript(script + '\nexport { reveal };')));

class ImageTarget extends EventTarget {
  loaded = false;
  constructor(public complete: boolean, public naturalWidth: number) { super(); }
  toggleAttribute(name: string, enabled: boolean) {
    expect(name).toBe('data-loaded');
    this.loaded = enabled;
  }
  removeAttribute(name: string) { this.toggleAttribute(name, false); }
  set src(_: string) { throw Error('The renderer must not restart a failed request'); }
}

test('a missing background makes no request and SSR leaves deferred decoration hidden', () => {
  for (const src of [null, undefined, '']) expect(render(Background,{props:{src}}).body).not.toContain('<img');
  const html = render(Background,{props:{src:'/art.jpg'}}).body;
  for (const field of ['src="/art.jpg"', 'alt=""', 'loading="lazy"', 'decoding="async"']) expect(html).toContain(field);
  expect(html).not.toContain('data-loaded');
  expect(compiled.css?.code).toContain('[data-loaded]');
  expect(source).toMatch(/{#key src}\s*<img[^>]*use:reveal/);
});

test('cached success, cached failure and a deferred load after hydration use actual image dimensions', () => {
  const cached = new ImageTarget(true, 640);
  reveal(cached).destroy();
  expect(cached.loaded).toBe(true);
  for (const complete of [true, false]) {
    const image = new ImageTarget(complete, 0);
    const action = reveal(image);
    expect(image.loaded).toBe(false);
    image.naturalWidth = 640;
    image.dispatchEvent(new Event('load'));
    expect(image.loaded).toBe(true);
    expect(image.dispatchEvent(new Event('error', {cancelable:true}))).toBe(true);
    expect(image.loaded).toBe(false);
    action.destroy();
  }
});

test('changing the URL detaches late events and starts with an empty surface', () => {
  const old = new ImageTarget(false, 0);
  reveal(old).destroy();
  const current = new ImageTarget(false, 0);
  const action = reveal(current);
  old.naturalWidth = 400;
  old.dispatchEvent(new Event('load'));
  expect(old.loaded).toBe(false);
  expect(current.loaded).toBe(false);
  current.naturalWidth = 400;
  current.dispatchEvent(new Event('load'));
  expect(current.loaded).toBe(true);
  action.destroy();
});
