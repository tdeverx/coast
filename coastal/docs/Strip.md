# Strip

<!-- options: written by `bun run docs`, from the piece itself -->

One title as a strip of its picture, for a row where the size of each says something: how long it takes, how often it was chosen, or which one you are at. It answers like a `Card`, with the same glass and the same words in its foot, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  |  |
| `art` | `string` | required | A wide picture. For a `bar` a tall one. |
| `as` | `'slice' \| 'length' \| 'bar'` | `'slice'` | `slice`: narrow, and as wide as a wide card once it is `open`. `length`: as wide as it is long. `bar`: as high as it was chosen, and as wide as a poster while it is pointed at. |
| `part` | `number` | `1` | How long or how high, where 1 is as wide as a wide card or as high as any card. |
| `done` | `number` |  | How far someone is in it, from 0 to 1. What is still to come is dark. |
| `open` | `boolean` | `false` | For a `slice`: this is the one that is open. |
| `count` | `string` |  | For a `bar`: what its height stands for, on top of it. |
| `faces` | `Face[]` | `[]` | For a `bar`: who they are, in place of the count. |
| `aside` | `boolean` | `false` | It does not fit what was asked for. When another one beside it is pointed at, it knows that by itself. |
| `onclick` | `() => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. |

<!-- /options -->

## Use

A concept, not approved. For a row where the size of each title says something. What a title is and where it stands in a page is for a [Card](Card.md).

```svelte
<Strip name={film.name} art={film.wide} open={open === film.id} onpoint={(is) => { if (is) open = film.id; }} onclick={go} />
<Strip as="length" name={film.name} line="1 h 54" art={film.wide} part={114 / 150} done={0.4} />
<Strip as="bar" name={film.name} art={film.tall} part={plays / most} count={`${plays}`} />
```

- What is too narrow for words opens when it is pointed at, and says its name then. Of a row of slices one is always `open`. A finger opens one with a tap, so go to the title only when it is open already.
- Bars start at nothing: `part` is the count over the highest count, or the picture lies. Their `Section` is `foot`.
- `done` is for one title in a row of many. For one thing with parts, like a series, use a [Tracker](Tracker.md).
