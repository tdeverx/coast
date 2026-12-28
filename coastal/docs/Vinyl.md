# Vinyl

<!-- options: written by `bun run docs`, from the piece itself -->

A record, as large as it fits in what it stands in: every song is a ring as wide as it is long, and the arm lies where it is now. A press on a ring puts it down there. Under it stands one song: the one pointed at, or else the one that is on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `art` | `string` | required | The cover, which is its label too. |
| `tracks` | `{ name: string; length: number }[]` | required | Its songs in order, and how long each is, in seconds. |
| `on` | `number` |  | Which one is on, counted from 0. Without it the arm lies beside the record. |
| `at` | `number` | `0` | Where that one is, in seconds. |
| `turns` | `boolean` | `false` | It plays, so it turns. |
| `onpick` | `(track: number) => void` |  | Someone put the arm down on another song. Without it the record is only there to see. |

<!-- /options -->

## Use

The record a song is on, in the [FullPlayer](FullPlayer.md), which takes it as `record`. It is as large as it fits in what it stands in. A song that is on no album is a record with one ring.

It turns only while something plays, and stands still for whoever wants less movement.

```svelte
<Vinyl name="Low Sun" {art} tracks={[{ name: 'First Light', length: 172 }]} on={0} at={84} turns onpick={(track) => play(track)} />
```
