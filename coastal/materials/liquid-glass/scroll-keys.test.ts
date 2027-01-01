import { afterAll, expect, test } from 'bun:test';
import type { Link } from '../linked.svelte';
import { linkScroll } from './linked-scroll';

/** A page that has more below, without a browser. A key goes by the document first and by the window after that. */
const had = { Element: globalThis.Element, getComputedStyle: globalThis.getComputedStyle };
class El { scrollTop = 0; scrollLeft = 0; clientHeight = 800; scrollHeight = 3000; clientWidth = 1000; scrollWidth = 1000; parentElement = null; ownerDocument?: unknown; closest(): unknown { return null; } scrollTo({ top = 0 }) { this.scrollTop = top; } }
Object.assign(globalThis, { Element: El, getComputedStyle: () => ({ overflowY: 'auto', overflowX: 'visible', scrollPaddingTop: '0', scrollPaddingBottom: '0' }) });
afterAll(() => { Object.assign(globalThis, had); });

function world(held = false) {
  const view = new EventTarget(), page = new El(), body = new El(), doc = Object.assign(new EventTarget(), { defaultView: view, scrollingElement: page, body });
  page.ownerDocument = body.ownerDocument = doc;
  const host = Object.assign(new EventTarget(), { ownerDocument: doc }) as unknown as HTMLElement, link = { drawn: true, still: true, moved() {} } as unknown as Link;
  const stop = linkScroll(host, link, () => held);
  const press = (key: string) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key });
    Object.defineProperty(event, 'target', { value: body });
    doc.dispatchEvent(event); view.dispatchEvent(event);
    return event.defaultPrevented;
  };
  return { view, page, press, stop };
}

test('what plays gets Space before the page scrolls', () => {
  for (const held of [true, false]) {
    const { view, page, press } = world(held), got: boolean[] = [];
    view.addEventListener('keydown', (event) => { got.push(event.defaultPrevented); event.preventDefault(); });
    press(' '); press(' ');
    expect(got).toEqual([false, false]);
    expect(page.scrollTop).toBe(0);
  }
});
test('with nothing that takes it, Space scrolls the page once', () => {
  const { page, press, stop } = world();
  expect(press(' ')).toBe(true);
  expect(page.scrollTop).toBe(700);
  stop(); press(' ');
  expect(page.scrollTop).toBe(700);
});
