# Morph

<!-- options: written by `bun run docs`, from the piece itself -->

One piece of glass that opens into several. The first is always there, the rest grow out of it and go back in. It moves with push.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `pieces` | `Snippet[]` | required | A surface each. The first one stays. |
| `material` | `'glass' \| 'clear'` | `'glass'` |  |
| `down` | `boolean` | `false` | One under the other instead of side by side. |

<!-- /options -->

## Use

One button that opens into a few. Give it a snippet for each surface, the button that opens it first.

```svelte
<Morph {open} pieces={[more, search, layers]} />
```

What is folded away cannot be pressed or tabbed to.
