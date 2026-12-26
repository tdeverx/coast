# Tracker

<!-- options: written by `bun run docs`, from the piece itself -->

How far someone is in something with parts: a universe, a collection, a show, a book, a series of books or comics. One line goes through all of it, as a player's goes through a film. It is lit up to where they are, and a dot says what is on the screen. Dragged along, that goes with it, and what is there comes out over the line.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is the line of, for a screen reader. |
| `at` | `number` | required | Where you are. The line is lit up to there. |
| `length` | `number` | required | How long all of it is, in whatever `at` counts in, like hours, episodes or pages. |
| `look` | `number` |  | What is on the screen now, from `Stops`. |
| `chapters` | `Chapter[]` | `[]` | Its parts, whatever they are: phases, films, seasons, books or chapters. The line is cut where each of them begins, and the one on the screen is named over it. |
| `note` | `string` |  | A few words on the right, like how much of it is behind you. |
| `step` | `number` | `1` | How far an arrow key goes. |
| `says` | `(at: number) => string` |  | A place on it in words, for a screen reader. |
| `glimpse` | `(at: number) => { art?: string; name: string; line?: string }` |  | What is there, for whoever points or drags. |
| `onlook` | `(to?: number) => void` | required | Hears where to go while it is dragged, and nothing once it is let go. |
| `start` | `Snippet` |  | A button at its left end. |
| `end` | `Snippet` |  | A button at its right end. |

<!-- /options -->



## Use

How far someone is in anything with parts that is worth keeping track of. Not for music.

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

<Dock at="bottom" wide><Tracker label="Marvel" at={26} length={176} {look} {chapters} {glimpse} onlook={(to) => stops.go(to)} /></Dock>
```

- `at` lights the line and only changes when someone gets further. `look` is the dot, and goes along with the page. When the page opens at `at`, the two are one.
- Give the `Stop` someone is at only a `from`, the same as `at`, so it is one place on the line.
- Next to a row of [Frames](Frames.md), `look` is the one in the middle, and `onlook` brings another there.
- `glimpse` is what comes out over the line for a pointer or a finger. Its picture can be left out, like for a page of a book. Without `glimpse` nothing comes out.
- It counts in whatever `length` does, like hours. `says` turns a place into words for a screen reader.
