# Pictures

<!-- options: written by `bun run docs`, from the piece itself -->

A few pictures in one place, one shown at a time. The next comes up while the last goes. It fills what it is in.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `all` | `{ id: string; art?: string }[]` | required |  |
| `shown` | `string` |  | The id of the one to show. Nothing shows for one without a picture. |

<!-- /options -->

## Use

```svelte
<Pictures all={people} shown={front} />
```

Behind something that changes subject, like the dial of `Faces`. It fills its parent, so the parent decides how big it is.
