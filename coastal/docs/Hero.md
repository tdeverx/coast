# Hero

<!-- options: written by `bun run docs`, from the piece itself -->

A picture to every edge with its words standing on the foot of it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required |  |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

The first thing on a page. Words go inside, the picture and its fade are taken care of.

```svelte
<Hero art={picture}><Text as="h1" role="hero">Saltglass</Text></Hero>
```
