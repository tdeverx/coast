# Record

<!-- options: written by `bun run docs`, from the piece itself -->

An album as the record itself. Each track is a band as wide as it is long, cut deeper the more it is played, and a scratch marks one that is often skipped. The needle goes where someone points, and then it plays.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `tracks` | `Track[]` | required |  |
| `art` | `string` | required | The sleeve, on the label in the middle. |
| `on` | `number` |  | The track the needle is on. |

<!-- /options -->


## Use

How an album is played. Each track is a band as wide as it is long and cut deeper the more it is played. A scratch marks one that is often skipped. It is optional, so it comes from `coastal/charts`.

```svelte
<Record {tracks} art={sleeve} on={track} />
```

- The needle goes to the chosen track, and then the record turns. With reduced motion it stays still.
- Its `Widget` is `round` and `bare`.
