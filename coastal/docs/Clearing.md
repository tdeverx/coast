# Clearing

<!-- options: written by `bun run docs`, from the piece itself -->

What is in it, as sharp as something is near: at first only its colours. The browser blurs the picture itself, so it is worked out for each step and not for what lies behind.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `clear` | `number` | required | From 0, only its colours, to 1, sharp. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Around one picture, inside something that cuts it off. [Media](Media.md) does that with `clear`, so use that for a picture of a title.

```svelte
<Clearing clear={0.6}><img src={title.art} alt={title.name} /></Clearing>
```
