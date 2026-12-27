# Lanes

<!-- options: written by `bun run docs`, from the piece itself -->

Several stories side by side through the same time, each on a line of its own, with the main one large in the middle. Where one runs into another its line goes over to it. It goes sideways, from the first to the last, and opens at the one you are at. The rows are as high as the screen has room for.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `lanes` | `Lane[]` | required | The main one first. |
| `order` | `string[]` | required | The ids of everything in all of them, in the order of time. |
| `meetings` | `Meeting[]` | `[]` |  |
| `at` | `string` |  | The id of the one you are at. It opens with that in the middle. |
| `picked` | `string` |  | The id of a lane to look at. The lines of the others step back. |
| `children` | `Snippet<[id: string, main: boolean]>` | required | Draws one, a poster `Card`. Its row says how large. |

<!-- /options -->

## Use

For several stories in the same years that touch now and then. The first lane is the main one and stands large in the middle.

```svelte
<Lanes label="Marvel" {lanes} order={ids} meetings={[{ from: 'logan', to: 'deadpool-wolverine', colour }]} at={next}>
  {#snippet children(id)}<Card name={titles[id].name} art={titles[id].tall} />{/snippet}
</Lanes>
```

Lanes that are never there at the same time share a row, so there are no more rows than needed. `picked` looks at one of them.
