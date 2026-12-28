# Rail

<!-- options: written by `bun run docs`, from the piece itself -->

A side when it is closed: a slim strip down the right of the screen that is always there, with the pictures and icons of what is in it. No box of its own: like the side it stands on the blur, of which a sliver stays (`Edge rail`). What is pointed at says what it is in one piece of glass that grows out from behind it to the left, and goes along from one to the next. The picture itself never moves: it is the right end of it. Pressed, that same glass grows on into the page of it, beside the strip. It goes back behind what it came from. Someone's picture goes over into their page. What closes the page splits off its glass there, and flows back into it. The page of a pill splits out of that pill, which closes it meanwhile. What there is to say about it splits out of it the same way, and flows back in when that has been said.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `there` | `boolean` | `true` | It is part of the screen, so the page leaves room for it. Turn it off on a phone, over a film, or for whoever does not want it. |
| `open` | `boolean` | `false` | The side it belongs to is open and has its place. |
| `notes` | `NoteContent[]` | required | The ones it is about, like friends, in the order they stand. As many as there are: they scroll, and only those in sight exist. Their `actions` stand at the far end of what they say, for something like a pin. |
| `foot` | `NoteContent[]` | `[]` | The few that stay put at the foot. |
| `last` | `NoteContent` |  | Stands in a pill of its own under all of that, like the `Pill` on top: its icon, and how much is new. |
| `news` | `NoteContent[]` | `[]` | Everything there is to say about `last`, the newest first. It comes out of that pill beside the strip, one at a time, and says how many more wait. While a page is open it waits. |
| `onleave` | `(note: NoteContent, sent: boolean) => void` |  | This one has been said, or was sent away by hand, and then `sent` is true. Take it out of `news`. |
| `page` | `SidePage` |  | What was pressed, to use right there beside the strip, while everything else stays as it is. The `open` of a note brings it. Another one takes its place in the same glass. |
| `from` | `string` |  | The `id` of the one on the strip that the page is of. It stands next to that, or without one next to the `Pill` on top. |
| `back` | `() => void` |  | The way back, for a page that came out of another. Only such a page has its title over it: what the first one is about stands right beside it. |
| `onclose` | `() => void` |  | Someone wants the page gone: a press beside it, or Escape. |

<!-- /options -->

## Use

What a [Side](Side.md) is while it is closed: a slim strip down the right of the screen, always there. Goes in the hub layer, before the `Side`, with the same `Edge` in the blur layer behind both. `rail` tells that `Edge` to leave a sliver.

```svelte
<!-- the blur layer -->
<Edge at="right" shade shown={hub} rail={there} />
<!-- the hub layer -->
<Rail label="Your hub, closed" {there} open={hub} notes={friends} {foot} {page} {from} {back} onclose={home} />
<Side label="Your hub" open={hub} onclose={() => (hub = false)}>…</Side>
```

It has no body of its own. Pictures and icons stand straight on the blur.

Everything on it is a `NoteContent`, the same one the side shows as a row, so both say the same thing. The strip shows the first face, with its status, or else the picture, or else the icon. `news` is a dot at the icon, `done` a line round the picture. What a press does is `open`: show its page beside the strip. Its `actions` are not offered here, they are on that page.

What is pointed at, or reached by keyboard, says its title and its line. The glass for that grows out from behind the picture to the left, with the picture as its right end, and goes back behind it. The picture itself never moves and has no look of its own for being pointed at. A finger does not point, so there a press opens the page at once. A screen reader hears the same words as the name of the button.

It is one piece of glass: it goes along from one to the next and takes the next size, and it does not exist while nobody points. What stays put at the foot has one of its own, because that stands over the blur and what scrolls stands under it. From the one to the other the first goes back and the second comes out.

- `page` is a page of the side, the same one it would show open, and `from` the `id` of the one it belongs to. The glass that says what is pointed at grows into it, and while it is there it goes along to the next one that is pressed. It never goes away in between. It stands beside the one it belongs to, as near as the screen has room for. What does not fit scrolls, out to the edge of the glass on every side and there under an `Edge` of its own, but only at an end that has more to scroll to. Nothing in it is cut off, also not while it grows.
- Without `from` the page belongs to the `Pill` on top, and its glass grows out beside that. The pill stays what it is, so pressed again it can open the whole side.
- A page with `art` has that picture in the top right corner of the glass, behind everything and staying put while the page scrolls. See [Scene](Scene.md).
- The first page has no title over it, because the picture or icon it is about stands right beside it. A screen reader still hears the title. A page about someone begins with their [Profile](Profile.md), whose name leads to the whole of it. Any other page with an `href` has a line in it that leads there.
- What closes the page stands in the place on the strip that it came from: a round button that splits off the glass when it grows into the page, and flows back into it when that goes. `last` is glass already, so its page splits out of that pill and flows back into it, and the pill itself closes it meanwhile. Pointed at, the pill says nothing more.
- Someone's picture goes over into their page when the same face stands in it, like at the front of a row, and comes back when that closes. Nothing has to be handed over for that.
- The `actions` of a note stand at the far end of what it says, for one small thing that can be done right there, like a pin. A finger cannot point, so have it on the page too.
- Hand over the notes in another order and the strip follows: one that comes, goes or changes places grows or shrinks out of focus where it stands, and the others move up.
- `back` is for a page deeper in, and that one has its title over it, with the way back. With `named` only the way back stands there, in the corner, and the page starts as high as without. `onclose` is a press beside it, Escape, or the same one pressed again: put `page` back to nothing. The side stays closed throughout. What the pill has to say waits until the page is gone, because a note would stand over it.
- `notes` can be any number. They scroll, and only those in sight exist. At both ends they go on under the pill and under what stays put, behind the same blur as in a side. Reach one there by pointer or keyboard and it comes into sight first.
- `foot` is for the few that stay put.
- `last` stands under those in a pill of its own, with its `news` as a number, like the [Pill](Pill.md) on top. For the one place with news that is not yours, like the server's.
- `news` is what there is to say about `last`. It is a note as the [Pill](Pill.md) on top says it, answers included, but it splits out of the pill at the foot and stands beside the strip. When it has been said it flows back in. One at a time, the newest first, with how many more wait. By the same rules: it holds still under a pointer or the keyboard, one with `stays` goes by itself, and Escape or a pull up sends it away. `onleave` hears of all of that. While a page is open it waits, and it goes on into the page of `last` in the same glass when that is pressed. Hand it to the `Pill` on top instead while `there` is false, or nobody hears it.
- What is going on and how much is new does not go on it. The [Pill](Pill.md) says that, and stands `upright` on top of the strip, in the same column. The strip begins under it, however high it is. Nothing has to be handed over for that.

Open the side and the strip goes out of focus while its sliver of blur widens into the whole. Close it and it comes back the same way, also when a finger pushes the side away.

A [Player](Player.md) that stays open stands where the strip begins, so the strip starts under it for that long. Nothing has to be handed over for that. One that only opens under a pointer goes over the strip for a moment.

`there` is for the page to decide: not on a phone, where the strip would take too much of the width, not over a film, and not for someone who does not want it. While it is there a `Section` and a `Hero` keep what they say and their buttons clear of it. Pictures and rows go on under it.

Its blur and its glass follow a trailer on the page, unlike those of a side, because the page goes on while the strip is there.
