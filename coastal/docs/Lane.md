# Lane

<!-- options: written by `bun run docs`, from the piece itself -->

What comes one after another, side by side on one line, for a bar like the pill of a `Chat`: each a small picture with its name. What is over stands before the one that is on, and steps back. Only what is still to come can be moved: dragged along it goes before or after another, on a touchscreen after holding it, and with the keyboard by the arrows. On a phone the line has a row of its own, under what it is called.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `all` | `{ id: string; name: string; line?: string; art?: string \| string[]; off?: boolean }[]` | required | From first to last. One that is `off` is not there to be picked. |
| `label` | `string` | required | What they are together. On a phone it stands over them. |
| `now` | `string` |  | The one that is on. The line opens at it, and goes along with it. |
| `onpick` | `(id: string) => void` |  | Hears which one is pressed. Without it they are only shown. |
| `onmove` | `(id: string, by: number) => void` |  | Hears which one goes how many places on, so they can be put in order. Without it nobody can move them. |
| `menu` | `Snippet<[id: string]>` |  | `Cell`s for one that can be moved, on a right click, the menu key, or a finger that holds it and lets go. |
| `onback` | `() => void` |  | Back to what stood in the bar before it. |
| `children` | `Snippet` |  | What stands at its end, like a `Button` that adds one. |

<!-- /options -->

## Use

Stands in a bar of glass, most of all as the `row` of one of the `pages` in the pill of a [Chat](Chat.md). That page then has the pill to itself, and `onback` gives it back.

```svelte
{#snippet queue()}<Lane label="Queue" {all} {now} onpick={play} onmove={move} menu={does} onback={() => (hands.page = undefined)}><Button bare icon="plus" label="Add" menu={more} /></Lane>{/snippet}
<Chat player={{ hands, playing, pages: [{ id: 'queue', icon: 'list', label: 'Queue', row: queue }], … }} … />
```

- `all` holds what was before too. What comes after `now` can be moved, the rest stays where it is, so what is on never changes by moving something.
- `onmove` puts them in order in what you hand it, at once. Without it, as for someone who only follows along, there is nothing to take hold of.
- Leave out `onpick` where a press would do nothing.
- `menu` gets the one it is for. It is for what is rarely wanted, like taking one out.
- For something that fills an evening, where how long each takes matters, there is [Lineup](Lineup.md).
