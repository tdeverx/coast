// The router keeps the link someone pointed at last, to fetch where it goes. On a phone nobody points at another one, so a tap on a card
// kept all of the page it was on in memory for as long as the next page stood there.

/** The router lets go of the link it has, and with that of the page that link was on. Call it once another page is there. */
export function letGoOfLink() {
  // One that belongs to nothing. In the head, so it is never drawn and nothing else listens there.
  const link = document.createElement('a');
  link.href = location.href;
  document.head.append(link);
  link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
  link.remove();
}
