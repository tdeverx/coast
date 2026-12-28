# Vinyl

<!-- options: written by `bun run docs`, from the piece itself -->

A whole record: every song is a ring as wide as it is long, the arm lies where it is now, and a press on a ring puts it down there. The songs stand beside it, one side of the record after the other. The ring and its line answer together, whichever of them is pointed at.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `art` | `string` | required | The cover, which is its label too. |
| `tracks` | `{ name: string; length: number }[]` | required | Its songs in order, and how long each is, in seconds. |
| `on` | `number` |  | Which one is on, counted from 0. Without it the arm lies beside the record. |
| `at` | `number` | `0` | Where that one is, in seconds. |
| `turns` | `boolean` | `false` | It plays, so it turns. |
| `alone` | `boolean` | `false` | Only the record, as large as it fits in what it stands in, with one song named under it: the one pointed at, or else the one that is on. |
| `onpick` | `(track: number) => void` | required |  |

<!-- /options -->

## Use

A concept, not approved. The page of an album, large, with its songs beside it. Every groove is a song as wide as the song is long: pointing at a groove lights its song in the list and the other way round, and a press puts the arm there. On a phone the songs stand under it.

```svelte
<Vinyl name="Slow Harbour" {art} {tracks} on={2} at={41} turns onpick={(track) => play(track)} />
```

With `alone` only the record is drawn, as large as it fits. It takes its size from what it stands in, so that has to be a size container. [FullPlayer](FullPlayer.md) shows it that way.
