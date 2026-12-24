# Traveller

<!-- options: written by `bun run docs`, from the piece itself -->

One piece that lives in one place at a time and can move to another layer. It is the same piece the whole way, so whatever it was doing carries on, and nothing is ever drawn twice.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `to` | `HTMLElement` |  |  |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For the one pill, which lives in the bar and moves into the hub. Put it straight inside `Frame` and tell it where to be.

```svelte
<Traveller to={hub ? inHub : inBar}><Surface material="glass" shape="round">…</Surface></Traveller>
```
