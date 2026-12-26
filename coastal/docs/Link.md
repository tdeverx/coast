# Link

<!-- options: written by `bun run docs`, from the piece itself -->

Words that lead somewhere, on their own or as a title, with a quiet arrow behind them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `href` | `string` | required |  |
| `icon` | `IconName` |  |  |
| `role` | `'title' \| 'body' \| 'small'` | `'body'` |  |
| `away` | `boolean` | `false` | That is outside the app, and the arrow says so. |
| `onclick` | `(event: MouseEvent) => void` |  |  |

<!-- /options -->

# Link

## Use

```svelte
<Link label="All of them" href="/library" />
<Link role="small" label="On TMDB" href={page} away />
```

Words that lead somewhere and stand on their own. In a list of things it is a [Cell](Cell.md) with `href`, and for the one thing to do here a [Button](Button.md) with `href`. A [Section](Section.md) makes one of its title by itself.

There is `--space-nest` between the icon, the words and the arrow, as in everything else, and `--space-tight` in a `small` one.
