/**
 * Has an iOS display refresh at 120 Hz while glass moves, though glass itself is drawn at 60.
 *
 * WebKit updates the page in step with the display. Left alone the display runs at 60 Hz, and a
 * page that is a little late waits for the next refresh. At 120 Hz it waits half as long and is
 * back in step with the one after. On an iPhone 15 Pro that halves the updates that come late in
 * a page of pictures that scrolls, and the refreshes without a new frame of glass with them.
 *
 * ProMotion runs the display that fast while something is animated, so an all but transparent
 * pixel is. A hidden smooth scroll is known to do it too, but it does not belong here: WebKit gives
 * each 0.3 s, so it has to be sent off again and again, which made frames late itself.
 */

import { rateClass, rateMarkClass } from "../styles";

export interface DisplayRate {
  hold(): void;
  release(): void;
  destroy(): void;
}

export function createDisplayRate(parent: HTMLElement): DisplayRate {
  const doc = parent.ownerDocument;
  const host = doc.createElement("div");
  host.className = rateClass;
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-lg-ignore", "");
  parent.append(host);
  const mark = doc.createElement("span");
  mark.className = rateMarkClass;
  return {
    hold() {
      if (!mark.isConnected) host.append(mark);
    },
    release() {
      mark.remove();
    },
    destroy() {
      host.remove();
    },
  };
}
