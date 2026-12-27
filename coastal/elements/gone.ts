/** A picture that did not load leaves its place empty, instead of the browser's broken one. For a picture among others; the one of a card has `Media`, which tries the next. */
export const gone = (event: Event) => { (event.currentTarget as HTMLElement).style.visibility = 'hidden'; };
