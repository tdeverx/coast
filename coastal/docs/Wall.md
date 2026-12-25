# Wall

<!-- options: written by `bun run docs`, from the piece itself -->

Widgets of any width, set so that every line is full whatever is on it and in whatever order. Hold one and move it, and the others make room.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `items` | `WallItem[]` | required | In their order. Moving one hands over a new list. |
| `label` | `string` | required | For a screen reader. |
| `title` | `string` |  | A few words over it, like the name of a row, when there is more than one wall. |
| `roomy` | `boolean` | `false` | Higher ones, for a page that is about them. |
| `still` | `boolean` | `false` | They stay where they are. |
| `editing` | `boolean` | `false` | Someone is setting it up: one is picked up at once, and not only after it has been held. |
| `children` | `Snippet<[item: WallItem]>` | required | Draws one: a `Widget`. |

<!-- /options -->


## Use

For a page or a part of one that is made of many [Widget](Widget.md)s. Say how wide each would like to be and whether it is tall. The wall works out the lines, stretches them until they fit, and stacks low ones up to the height of a tall one. It is optional, so it comes from `coastal/charts`.

```svelte
<Wall label="Widgets" bind:items>{#snippet children(item)}<Widget name={item.id}>…</Widget>{/snippet}</Wall>
```

- Someone holds a widget to move it, and the others make room. With `editing` one comes along at once. `still` leaves all of them where they are, for a short version in a side.
- A tall one is as high as a panel is wide, two low ones with their gap make one tall one. `roomy` is for a page that is about them.
- On a narrow wall, like a column, nothing is squeezed in beside something that fills a line by itself. A small one that ends up alone is stretched to a whole line.
- It hands over a new list when the order changes. Keep that, it is all there is to remember.
- `title` puts a few words above it, for a page with more than one wall.
