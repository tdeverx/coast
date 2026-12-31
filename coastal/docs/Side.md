# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. Its content scrolls under the blur at both ends, right to the edge. A header, a foot and what is in its corner stay put over all of it. A page can take the place of the content, and something deeper can slide over both. The header stays as it is, and what is behind it too.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `onclose` | `() => void` |  | Someone wants it closed: a press outside it, a swipe back to the side, or a screen reader. The button for it is one of those `beside` the pill. Without this it stays, and what is beside it can be used meanwhile. |
| `label` | `string` | required |  |
| `header` | `Snippet` |  | Stays put along the top, and may take the whole side. It places itself. |
| `preview` | `Snippet` |  | Part of the header: stays put under it, comes and goes in focus, and the content runs out behind it. What the content is about, or changes. |
| `foot` | `Snippet` |  | Stays put in the middle of the foot, on the blur, like a button that leads further down. |
| `footed` | `boolean` | `true` | Brings the foot in, and out again. |
| `corner` | `Snippet` |  | Stays put in the right-hand corner of the foot, whatever the content is and also while the header has the whole side, like the button for settings. |
| `start` | `Snippet` |  | In the left-hand corner of the foot while there is no `back`, for something that only belongs to the content itself. |
| `started` | `boolean` | `true` | Brings that in, and out again. |
| `back` | `() => void` |  | The way out of a page, in the left-hand corner of the foot. For a page whose button is out of sight by then. |
| `covered` | `boolean` | `false` | The header has the whole side, so the content steps out of sight and out of reach. |
| `page` | `SidePage` |  | Takes the place of the content, in and out of focus, under the same header. The content stays where it was, for when it is taken away again. |
| `deeper` | `SidePage` |  | One level further in, over the content or the page, which waits under it. Another `id` is further in again, and one it came past goes back. |
| `over` | `Snippet` |  | Over what scrolls and under the header and the foot: the `Edge` that a `Caption` stands on, where the side is over the page. |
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

The content scrolls to the very top and bottom of the screen. At rest, its first and last pieces stand where the blurs end, and both come from `--reach-blur`, so they cannot drift apart. Like the blurs it goes on past the screen by `--space-section`, so no blur over it is cut off. That is built in: another project that uses it gets the same. Pieces keep the margin at the sides, only a `Section` runs past it. A row of cards in one goes on towards the page as well, and runs out where the blur behind the side does, so what is behind the side is as wide as that blur while there is a row.

It slides in step with the glass (`useMotion` in `materials/linked.svelte.ts`), on push and over the same distance as the `Edge` behind it. What is in it and says `data-arrives`, like each of the [Rows](Rows.md) and [Cells](Cells.md), follows one after the other. Closing it, or a page in it, gives the keyboard back to what opened it.

A `header` stays put along the top, over the content and its blurs. When it opens over the whole side, like `Switcher`, set `covered`, and the content goes out of focus, as it does for a page, until it closes.

A `preview` is part of the header: it stays put under it, and the content runs out behind it. It is for what everything in the content is about, like the ticket of a party while you plan that. Or for a side that is as wide as the screen and changes something you then could not see: that stands there, and its options under it. It comes and goes in focus, and the content moves along to where it ends.

A [Card](Card.md) that is pressed in it stays where it is on the screen, whatever comes, grows or goes above it because of that. So picking several, one after another, never moves the next one away.

A `corner` stays put in the right-hand corner of the foot, over the content and the blur, and goes on being the same button whatever page is there, also while the header has the whole side. The `foot` stands in the middle of the same line, so what is in it has to be short enough to leave the corner free: one button of a word or two.

`start` is for a button in the left-hand corner that only belongs to the content itself. `started` brings it in and out, and `back` takes its place.

`glide()` brings the content back to its top, and with something in it that stands right under the header, for a button that leads to a part of what is there already. Someone who scrolls meanwhile stops it.

`over` is for the `Edge` a [Caption](Caption.md) stands on, where the side is over the page and covers the one in the blur layer. The words then stay clear of what scrolls, and the header and the foot stay clear of the blur.

`back` puts an arrow in the left-hand corner of the foot for as long as it is there. It is the way out of what is `deeper`: the line that opened that is out of sight by then. A `page` closes with the button that opened it, which stays.

A `page` takes the place of the content, for what one button in the header or the corner opens, like settings. The content goes out of focus while the page comes into it, and back the same way. Only the content changes: the header stays as it is, and so do the blur and the shade behind it, so a page never brings its own. The button is on while its page is there, and pressing it again takes `page` away. So does Escape. The content underneath keeps its place. The title is the first thing in the page, scrolls with it, and leads to the whole of it with `href`. A page that begins with a `Profile` is `named`: that says whose it is, and no title stands over it.

```svelte
<Side label="Your hub" open={hub} onclose={close} page={at && pages[at]}>…</Side>
```

Each page scrolls by itself and is made anew when it opens, so what is in it can scroll to where it wants to start as it is made (`onMount`), and hears when it goes: its snippet is handed `here`, which turns false the moment it is left. It is handed the page too, for a snippet that draws several of them: go by its `id`, so one that slides away keeps showing what it was.

What a line in the content or in a page leads to is `deeper`, a page too. It comes from the right on push while what it came from steps left under it, and leaves the same way back. As deep as it takes: hand over another `id`, and the one before to go back a step. So a button of the frame changes what is there, and a line in it goes further in. What was there steps left, also when a `page` comes along with what is deeper: that page is only made once it is out of sight, for on the way back. So hand over a `page` only where the way back leads to it.

With a [Rail](Rail.md) it is never quite gone: a slim strip of what is in it stays while it is closed.

A page can be about something with a picture, like a party and its film. `art` puts that in the corner behind it, see [Scene](Scene.md). `faces` are the people it is about. With `from`, the `id` of the note in [Rows](Rows.md) that was pressed, the picture and the faces go over from that row to the page and back again: the faces to wherever the page shows them, like in a [Crowd](Crowd.md). Without it they come up where they are.

```svelte
<Side page={{ id: 'party', title: 'Party', art: film.wide, faces, from: note.id, content }} back={close} …>…</Side>
```
