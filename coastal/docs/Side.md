# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. Its content scrolls under the blur at both ends, right to the edge. A header, a foot and what is in its corner stay put over all of it. A page can take the place of the content. The header stays as it is, and what is behind it too.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `onclose` | `() => void` |  | Someone wants it closed: a press outside it, a swipe back to the side, or a screen reader. It has no button for that in sight. Without this it stays, and what is beside it can be used meanwhile. |
| `label` | `string` | required |  |
| `header` | `Snippet` |  | Stays put along the top, and may take the whole side. It places itself. |
| `preview` | `Snippet` |  | Stays put at the top, under the header, and the content scrolls away under it: what the content is about, or changes. |
| `foot` | `Snippet` |  | Stays put in the middle of the foot, on the blur, like a button that leads further down. |
| `footed` | `boolean` | `true` | Brings the foot in, and out again. |
| `corner` | `Snippet` |  | Stays put in the right-hand corner of the foot, whatever the content is and also while the header has the whole side, like the button for settings. |
| `back` | `() => void` |  | The way out of a page, in the left-hand corner of the foot. For a page whose button is out of sight by then. |
| `covered` | `boolean` | `false` | The header has the whole side, so the content steps out of sight and out of reach. |
| `page` | `SidePage` |  | Takes the place of the content, under the same header. The content stays where it was, for when it is taken away again. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the hub layer, with `<Edge at="right" shade />` in the blur layer behind it. Open and close both together.

```svelte
<Side label="Your hub" open={hub} onclose={() => (hub = false)}>…</Side>
```

What opens it, the pill, stands over it in a layer of its own.

There is no button to close it. `onclose` hears each of the ways, so there is one place that closes it:

- A press beside it. That press only closes: it does not reach what is under the pointer.
- A swipe to the right, anywhere on it. The side, the blur behind it, the buttons of the pill and your picture all follow the finger. Past a third of its width, or with a flick, it goes, else it springs back. Up and down still scrolls, and what moves sideways itself, like a slider, a segment or the dial of faces, keeps the finger. On a phone the side is the whole screen, so there this is the way.
- A button that only a screen reader finds.

While it is open the page stays where it is, and a hero on it pauses its trailer. Its picture comes back when the side stands in its place, and the trailer goes on once the side is out of sight.

Leave `onclose` out for a side that stands beside the page and stays, like the one of the reference. Then nothing covers the page and it has no swipe.

Escape is for the page to listen for, one step at a time: the page in it, then the side. The keyboard goes into the side when it opens and back to the pill when it closes.

The content scrolls to the very top and bottom of the screen. At rest, its first and last pieces stand where the blurs end, and both come from `--reach-blur`, so they cannot drift apart. Like the blurs it goes on past the screen by `--space-section`, so no blur over it is cut off. That is built in: another project that uses it gets the same. Pieces keep the margin at the sides, only a `Section` runs past it.

It slides in step with the glass (`useMotion` in `materials/linked.svelte.ts`), on push and over the same distance as the `Edge` behind it. What is in it and says `data-arrives`, like each of the [Rows](Rows.md) and [Cells](Cells.md), follows one after the other. Closing it, or a page in it, gives the keyboard back to what opened it.

A `header` stays put along the top, over the content and its blurs. When it opens over the whole side, like `Switcher`, set `covered`, and the content steps left, as it does under a page, until it closes.

A `preview` stays put at the top while the content scrolls away under it. It is for a side that is as wide as the screen and changes something you then could not see: that stands there, and its options under it. Where the page is still in sight next to the side, leave it out.

A `corner` stays put in the right-hand corner of the foot, over the content and the blur, and goes on being the same button whatever page is there, also while the header has the whole side. The `foot` stands in the middle of the same line, so what is in it has to be short enough to leave the corner free: one button of a word or two.

`back` puts an arrow in the left-hand corner of the foot for as long as it is there. Give it to a page that a line in the content opened, or that is deeper than the first: the button for those is out of sight by then. A page behind a button that stays, like Activity, closes with that one.

A `page` takes the place of the content, for what one button in the header or the corner opens, like settings. It comes from the right on push while the content steps left under it, and leaves the same way back. Only the content changes: the header stays as it is, and so do the blur and the shade behind it, so a page never brings its own. The button is on while its page is there, and pressing it again takes `page` away. So does Escape. The content underneath keeps its place. The title is the first thing in the page, scrolls with it, and leads to the whole of it with `href`.

```svelte
<Side label="Your hub" open={hub} onclose={close} page={at && pages[at]}>…</Side>
```

Each page scrolls by itself and is made anew when it opens, so what is in it can scroll to where it wants to start as it is made (`onMount`), and hears when it goes: its snippet is handed `here`, which turns false the moment it is left. It is handed the page too, for a snippet that draws several of them: go by its `id`, so one that slides away keeps showing what it was.

A page can lead to another, as deep as it takes: hand over a `page` with another `id`. The way back is `back`.
