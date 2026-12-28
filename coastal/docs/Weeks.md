# Weeks

<!-- options: written by `bun run docs`, from the piece itself -->

A picture cut into the days ahead: days down, times across. A press on a piece picks that moment, and shows its part of the picture. The days stay where they are, and the times go past beside them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What a screen reader calls all of it. |
| `days` | `{ id: string; label: string; line?: string; says?: string }[]` | required | From top to bottom. `line` is under its name, like the date. `says` is how it is said together with a time, when that is not its name. |
| `times` | `{ id: string; label: string }[]` | required | From left to right. |
| `art` | `string` |  | The picture it is cut from. |
| `picked` | `string[]` | required | The moments that are picked, each as the `id` of its day, a space, and that of its time. |
| `onpick` | `(moment: string) => void` |  | Hears which one is pressed. |
| `from` | `string` |  | The time it starts at. What comes before is there to scroll back to. |
| `past` | `(moment: string) => boolean` |  | Which moments are over, so they can't be picked any more. Their pieces are not there. |
| `only` | `boolean` | `false` | Only the moments that are picked are left, to choose from. |
| `lit` | `string[]` |  | Of those, the ones that count. The others step back. |
| `faces` | `Record<string, Face[]>` | `{}` | Who can make it, by moment. They stand on its piece. |

<!-- /options -->



## Use

Approved, for picking when a party is. The only way to pick a time there: one piece is the time, several are for the others to choose from.

```svelte
<Weeks label="When" {days} {times} art={film.wide} from="2030" {picked} onpick={pick} />
<Weeks label="When" {days} {times} art={film.wide} {picked} only lit={[best]} {faces} onpick={settle} />
```

- A moment is the `id` of its day, a space, and that of its time, like `2026-12-28 2030`.
- Hand it a week at a time, with a [Cell](Cell.md) under it for more days. The picture begins again with every week.
- `only` is for once someone else has to choose. Then `lit` are the ones that count: what most can make, or what you can make yourself.
- Three faces at most stand on a piece. All of them are said.
