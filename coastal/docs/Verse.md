# Verse

<!-- options: written by `bun run docs`, from the piece itself -->

Words that go along with what is heard: the lines of a song, or the sentences of a book that is read out. The one that is said has all of the ink, and the others come up from below and leave at the top. Someone can look ahead or back with a wheel or a finger. A moment after they stop it goes back to now.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is of, for a screen reader. |
| `lines` | `Line[]` | required |  |
| `at` | `number` | required | Where it is, in seconds. |
| `size` | `'long' \| 'title'` | `'long'` | `long` for a song, which has few words in a line. `title` for sentences. |
| `onseek` | `(seconds: number) => void` | required | To this moment: a press on a line. |

<!-- /options -->

## Use

A concept, not approved. Words that go along with what is heard: a song, or a book that is read out. The [FullPlayer](FullPlayer.md) draws it from its `lines`. Scroll to look ahead, it comes back by itself. A press goes to that moment. `lineAt` gives the line a moment is in. Each line is a [VerseLine](VerseLine.md).

```svelte
<Verse label="Slow Harbour" lines={[{ at: 0, text: 'Morning on the slow harbour' }, { at: 6, text: 'Nobody is up but the gulls and me' }]} at={seconds} onseek={(to) => (seconds = to)} />
```
