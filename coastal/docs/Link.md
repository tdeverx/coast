# Link

<!-- options: written by `bun run docs`, from the piece itself -->

Words that lead somewhere, on their own or as a title, with a quiet arrow behind them. Without `href` it opens something right here.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required |  |
| `href` | `string` |  | Left out for what only does something here, with `onclick`. |
| `icon` | `IconName` |  |  |
| `role` | `'title' \| 'body' \| 'small'` | `'body'` |  |
| `away` | `boolean` | `false` | That is outside the app, and the arrow says so. |
| `bare` | `boolean` | `false` | Without the arrow, for one of several short words beside each other. |
| `onclick` | `(event: MouseEvent) => void` |  |  |

<!-- /options -->

# Link

## Use

```svelte
<Link label="All of them" href="/library" />
<Link role="small" label="On TMDB" href={page} away />
<Link bare label="Comedy" href="/genres/comedy" />
```

Words that lead somewhere and stand on their own. In a list of things it is a [Cell](Cell.md) with `href`, and for the one thing to do here a [Button](Button.md) with `href`. A [Section](Section.md) makes one of its title by itself.

`bare` leaves the arrow out, for one of several short words beside each other, like the facts of a [Hero](Hero.md) and what stands over its name. With `onclick` and no `href` it is a button that opens something right here.

There is `--space-nest` between the icon, the words and the arrow, as in everything else, and `--space-tight` in a `small` one.
