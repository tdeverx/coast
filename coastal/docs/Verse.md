# Verse

<!-- options: written by `bun run docs`, from the piece itself -->

Words that go along with what is heard: the lines of a song. The one that is said has all of the ink, and the others come up from below and leave at the top. Someone can look ahead or back with a wheel or a finger. A moment after they stop it goes back to now.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is of, for a screen reader. |
| `lines` | `Line[]` | required |  |
| `at` | `number` | required | Where it is, in seconds. |
| `onseek` | `(seconds: number) => void` |  | To this moment: a press on a line. Without it the lines are only there to read. |

<!-- /options -->

## Use

The words of a song, in the [FullPlayer](FullPlayer.md), which takes them as `lines`. It is as high as what it stands in. Each line is a [VerseLine](VerseLine.md). Only for words that come with their times: without those nothing can go along.

```svelte
<Verse label="Slow Harbour" lines={[{ at: 62, text: 'The boats come in on borrowed light' }]} at={64} onseek={(seconds) => seek(seconds)} />
```
