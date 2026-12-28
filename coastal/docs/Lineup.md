# Lineup

<!-- options: written by `bun run docs`, from the piece itself -->

What is on, one after another, each as high as it is long, made of its picture. Dragged up or down one goes before or after another, on a touchscreen after holding it: the others make room, and the order changes once it is let go. With the keyboard the arrows move it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `all` | `{ id: string; name: string; head: string; minutes: number; art?: string }[]` | required | From first to last. `head` is its largest word, like when it starts, and `minutes` how long it takes. |
| `between` | `{ label: string; menu?: Snippet }` |  | What is between two of them, like a break. With a `menu` it is a small button that changes it, for all of them. |
| `onmove` | `(id: string, by: number) => void` |  | Hears which one goes how many places on, so they can be put in order. |
| `onout` | `(id: string) => void` |  | Hears which one is taken out. |
| `onopen` | `(id: string) => void` |  | Hears which one is pressed, for ones that stay as they are. |

<!-- /options -->



## Use

Approved, for a night with more than one movie. Stands in a [Section](Section.md) or a [Stack](Stack.md), as wide as that.

```svelte
<Lineup {all} between={{ label: '15 min break', menu: breaks }} onmove={move} onout={out} />
```

- `onmove` puts them in order in what you hand it. Without it they stay as they are, and `onopen` makes each something to press.
- `head` is when each starts once that is known, and how long it takes until then.
- `between` with a `menu` is a small button, for what is between them to be changed right there. Without one it only says it.
- One alone needs none of this, its [Card](Card.md) says it all.
