# Meet

<!-- options: written by `bun run docs`, from the piece itself -->

Two people, subject by subject, on a picture of each. What lies between them they do not share, so it is dark.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shares` | `Share[]` | required |  |
| `a` | `Face` | required | The two of them. |
| `b` | `Face` | required |  |
| `on` | `number` |  |  |

<!-- /options -->


## Use

How close two people are, and on what. Where both faces meet, they agree. It is optional, so it comes from `coastal/charts`.

```svelte
<Meet {shares} a={you} b={friend} />
```

- For one person among many use [Near](Near.md).
