# Spine

<!-- options: written by `bun run docs`, from the piece itself -->

A book on a shelf: its back until it is `open`, and then it turns and shows its cover. As thick as it is long. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required |  |
| `line` | `string` |  |  |
| `art` | `string` | required | Its cover, a tall picture. |
| `thick` | `number` | `0.5` | From 0 to 1. |
| `high` | `number` | `1` | Where 1 is as high as any card. |
| `open` | `boolean` | `false` |  |
| `onclick` | `() => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. |

<!-- /options -->

# Spine

<!-- options -->
<!-- /options -->

## Use

A concept, not approved. For what has a back, like books and comics. A film has none.

```svelte
<Section title="Read next" foot>{#each books as one}<Spine {...one} open={out === one.id} onpoint={(is) => { if (is) out = one.id; }} onclick={() => open(one)} />{/each}</Section>
```

- One of a shelf is always `open`, so it says what it is, also for a finger.
- They are not as high as each other, so their [Section](Section.md) is `foot`.
