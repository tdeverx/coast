# Tracker

<!-- options: written by `bun run docs`, from the piece itself -->

How far someone is in something with parts: a universe, a collection, a show, a book, a series of books or comics. It is the bar of a player, for all of that at once: play at its end, the line with a name and times over it, and a jump at each side while someone is at it. The line is lit up to where they are, and goes along with what is on the screen.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is the line of, for a screen reader. |
| `at` | `number` | required | Where you are. The line is lit up to there. |
| `length` | `number` | required | How long all of it is, in whatever `at` counts in, like hours, episodes or pages. |
| `look` | `number` |  | What is on the screen now, from `Stops`. The line goes along with it. |
| `chapters` | `Chapter[]` | `[]` | Its parts, whatever they are: phases, films, seasons, books or chapters. The line is cut where each of them begins. |
| `step` | `number` | `1` | How far an arrow key goes. |
| `what` | `(at: number) => There` | required | What is at a place on it: its name, a word about it, how far that is and what is left from there. With `art` that comes out over the line for whoever points or drags. |
| `onlook` | `(to?: number) => void` | required | Hears where to go while it is dragged, and nothing once it is let go. |
| `onback` | `() => void` |  | To the one before what is on the screen. Left out, there is none. |
| `onnext` | `() => void` |  | To the one after it. |
| `start` | `Snippet` |  | The `bare` glass button at its left end, to play or read on from where you are. |
| `end` | `Snippet` |  | Buttons at its right end, `bare` and without glass. |

<!-- /options -->



## Use

How far someone is in anything with parts that is worth keeping track of. Not for music.

Only on the page of the thing itself, never in or under a row of a page with many.

| For | It counts in | Its `chapters` |
| --- | --- | --- |
| A universe | hours | phases or eras |
| A collection | minutes | films |
| A show | minutes or episodes | seasons |
| A book | pages | chapters |
| A series of books | pages | books |
| Comics | issues | volumes |

At the foot of a long page of [Stops](Stops.md):

```svelte
<Stops label="Marvel, from start to end" at={next.id} bind:look bind:this={stops}>
  <Stop id="one" from={0} to={24}>…</Stop>
  <Stop id={next.id} from={26} full>…</Stop>
</Stops>

<Dock at="bottom" wide><Tracker label="Marvel" at={26} length={176} {look} {chapters} {what} onlook={(to) => stops.go(to)} /></Dock>
```

- `at` is where someone is, and only changes when they get further. `look` is what is on the screen. All of the ink goes up to the nearer of the two and less of it on to the other, so both can be seen. When the page opens at `at`, it looks as in a player.
- Give the `Stop` someone is at only a `from`, the same as `at`, so it is one place on the line.
- Next to a row of [Frames](Frames.md), `look` is the one in the middle, and `onlook` brings another there.
- `what` says what is at a place, over the line and in what comes out for a pointer or a finger. Its picture can be left out, like for a page of a book.
- `start` is the one glass button, to play or read on. What stands at the other end has no glass, as in a player.

Its middle and its jumps are the ones of the [Controls](Controls.md): [Along](Along.md) and [Jump](Jump.md).
