# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. Its content scrolls under the blur at both ends, right to the edge. A header, a foot and what is in its corner stay put over all of it. A page can take the place of the content, and something deeper can slide over both. The header stays as it is, and what is behind it too.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `onclose` | `() => void` |  | Someone wants it closed: a press outside it, a swipe back to the side, or a screen reader. The button for it is one of those `beside` the pill. Without this it stays, and what is beside it can be used meanwhile. |
| `label` | `string` | required |  |
| `header` | `Snippet` |  | Stays put along the top, and may take the whole side. It places itself. |
| `preview` | `Snippet` |  | Stays put at the top, under the header, and the content scrolls away under it: what the content is about, or changes. |
| `foot` | `Snippet` |  | Stays put in the middle of the foot, on the blur, like a button that leads further down. |
| `footed` | `boolean` | `true` | Brings the foot in, and out again. |
| `corner` | `Snippet` |  | Stays put in the right-hand corner of the foot, whatever the content is and also while the header has the whole side, like the button for settings. |
| `back` | `() => void` |  | The way out of a page, in the left-hand corner of the foot. For a page whose button is out of sight by then. |
| `covered` | `boolean` | `false` | The header has the whole side, so the content steps out of sight and out of reach. |
| `page` | `SidePage` |  | Takes the place of the content, in and out of focus, under the same header. The content stays where it was, for when it is taken away again. |
| `deeper` | `SidePage` |  | One level further in, over the content or the page, which waits under it. Another `id` is further in again, and one it came past goes back. |
| `half` | `Snippet` |  | Its left half: a second column, as wide as the content and one gap from it, for what goes along with all of it. It comes and goes with the side, scrolls by itself, and stays as it is while a page or something deeper has the right. Not on a screen too narrow for two. |
| `halved` | `boolean` | `true` | Brings the half in, and out again, while the side stays. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the hub layer, with `<Edge at="right" shade />` in the blur layer behind it. Open and close both together.

```svelte
<Side label="Your hub" open={hub} onclose={() => (hub = false)}>…</Side>
```

What opens it, the pill, stands over it in a layer of its own.

`onclose` hears each of the ways to close it, so there is one place that does:

- The close button at the top right. It is the last one `beside` the [Pill](Pill.md), so it comes out of the pill and flows back into it. Its `onclick` is the same function.
- A press beside it. That press only closes: it does not reach what is under the pointer.
- A swipe to the right, anywhere on it. The side, the blur behind it, the buttons of the pill and your picture all follow the finger. Past a third of its width, or with a flick, it goes, else it springs back. Up and down still scrolls, and what moves sideways itself, like a slider, a segment or the dial of faces, keeps the finger.
- A button that only a screen reader finds, in the side itself.

While it is open the page stays where it is, and a hero on it pauses its trailer. Its picture comes back when the side stands in its place, and the trailer goes on once the side is out of sight.

Leave `onclose` out for a side that stands beside the page and stays, like the one of the reference. Then nothing covers the page and it has no swipe.

Escape is for the page to listen for, one step at a time: the page in it, then the side. The keyboard goes into the side when it opens and back to the pill when it closes.

The content scrolls to the very top and bottom of the screen. At rest, its first and last pieces stand where the blurs end, and both come from `--reach-blur`, so they cannot drift apart. Like the blurs it goes on past the screen by `--space-section`, so no blur over it is cut off. That is built in: another project that uses it gets the same. Pieces keep the margin at the sides, only a `Section` runs past it.

It slides in step with the glass (`useMotion` in `materials/linked.svelte.ts`), on push and over the same distance as the `Edge` behind it. What is in it and says `data-arrives`, like each of the [Rows](Rows.md) and [Cells](Cells.md), follows one after the other. Closing it, or a page in it, gives the keyboard back to what opened it.

A `header` stays put along the top, over the content and its blurs. When it opens over the whole side, like `Switcher`, set `covered`, and the content goes out of focus, as it does for a page, until it closes.

A `preview` stays put at the top while the content scrolls away under it. It is for a side that is as wide as the screen and changes something you then could not see: that stands there, and its options under it. Where the page is still in sight next to the side, leave it out.

A `corner` stays put in the right-hand corner of the foot, over the content and the blur, and goes on being the same button whatever page is there, also while the header has the whole side. The `foot` stands in the middle of the same line, so what is in it has to be short enough to leave the corner free: one button of a word or two.

`back` puts an arrow in the left-hand corner of the foot for as long as it is there. It is the way out of what is `deeper`: the line that opened that is out of sight by then. A `page` closes with the button that opened it, which stays.

A `page` takes the place of the content, for what one button in the header or the corner opens, like settings. The content goes out of focus while the page comes into it, and back the same way. Only the content changes: the header stays as it is, and so do the blur and the shade behind it, so a page never brings its own. The button is on while its page is there, and pressing it again takes `page` away. So does Escape. The content underneath keeps its place. The title is the first thing in the page, scrolls with it, and leads to the whole of it with `href`. A page that begins with a `Profile` is `named`: that says whose it is, and no title stands over it.

```svelte
<Side label="Your hub" open={hub} onclose={close} page={at && pages[at]}>…</Side>
```

Each page scrolls by itself and is made anew when it opens, so what is in it can scroll to where it wants to start as it is made (`onMount`), and hears when it goes: its snippet is handed `here`, which turns false the moment it is left. It is handed the page too, for a snippet that draws several of them: go by its `id`, so one that slides away keeps showing what it was.

What a line in the content or in a page leads to is `deeper`, a page too. It comes from the right on push while what it came from steps left under it, and leaves the same way back. As deep as it takes: hand over another `id`, and the one before to go back a step. So a button of the frame changes what is there, and a line in it goes further in.

With a [Rail](Rail.md) it is never quite gone: a slim strip of what is in it stays while it is closed.

A page can be about something with a picture, like a party and its film. `art` puts that in the corner behind it, see [Scene](Scene.md). `faces` are the people it is about. With `from`, the `id` of the note in [Rows](Rows.md) that was pressed, the picture and the faces go over from that row to the page and back again: the faces to wherever the page shows them, like in a [Crowd](Crowd.md). Without it they come up where they are.

```svelte
<Side page={{ id: 'party', title: 'Party', art: film.wide, faces, from: note.id, content }} back={close} …>…</Side>
```

A `half` is a second column to the left of the content: as wide as it, one gap from it, with the same top, the same foot and the same blurs at its ends, so the two read as one side. It has no header and no button of its own: what turns it on and off stands with the other buttons of the side, and sets `halved`. It comes and goes with the side on push, and with `halved` in place.

```svelte
<Side label="Your hub" open={hub} onclose={close} {half} halved={widgets}>…</Side>
```

The half scrolls by itself, because the two hold different lists and the right one changes into pages while the left one stays. A press in it that opens something hands that to `page` or `deeper`, so it shows on the right and the half stays where it was. On a screen too narrow for two columns there is no half: put a few of its pieces in the content there. Behind it, `<Edge further>` takes the blur under it too.
