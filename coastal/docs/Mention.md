# Mention

<!-- options: written by `bun run docs`, from the piece itself -->

A name in a `Sentence`, with its face or its picture before it. It opens who or what it is. Its picture answers like every picture does: it lifts and gets a tint. The words stay in their sentence, and step back while they are held down.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `it` | `Mentioned` | required |  |
| `read` | `boolean` | `true` | Its sentence is the one that is read. |

<!-- /options -->

## Use

Part of a [Sentence](Sentence.md), which draws it. Someone has their face, round, and anything else its wide picture. Without `open` it is only read.

```svelte
<Mention it={{ name: 'Ana', art: face, someone: true, open: () => meet('ana') }} />
```
