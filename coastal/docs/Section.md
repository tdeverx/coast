# Section

<!-- options: written by `bun run docs`, from the piece itself -->

One titled part of a page. The row runs past both edges and starts and stops on them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

One row of a page. Put any pieces in it, they line up and scroll together.

```svelte
<Section title="Carry on">{#each titles as title}<Media shape="wide" art={title.art} name={title.name} />{/each}</Section>
```
