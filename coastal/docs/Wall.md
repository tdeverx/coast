# Wall

<!-- options: written by `bun run docs`, from the piece itself -->

Everything at once: as many posters as there are, as large as fits the screen, with nothing to scroll. On a phone they stay large enough to press, and the wall goes on down. In another order each one glides to its new place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `items` | `T[]` | required | All of them, in the order they stand. |
| `key` | `(item: T) => string` | required | What tells one from another, whatever its place. |
| `children` | `Snippet<[item: T]>` | required | Draws one: a poster `Card`. The wall says how large. |

<!-- /options -->

## Use

For seeing all of something at once. It works out how large each poster can be so that all of them are in sight.

```svelte
<Wall label="Marvel" items={titles} key={({ id }) => id}>
  {#snippet children(title)}<Card name={title.name} art={title.tall} aside={!lit(title)} />{/snippet}
</Wall>
```

Leave everything on it and let what does not count step back with `aside`, so the picture stays the same. In another order each one glides to its new place.
