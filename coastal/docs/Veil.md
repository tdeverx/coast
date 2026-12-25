# Veil

<!-- options: written by `bun run docs`, from the piece itself -->

The blur and the dark that words on a picture stand on, as in Everyday Coast's hero. It covers the picture it lies over. Under the words the picture keeps its light, loses its detail and ends in a sharp edge. On the other side it runs into the page. The blur goes on past the left of it by `--space-section`. Let the picture do that too, so there is something real to blur there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `narrow` | `boolean` | `false` | The words are as wide as the picture. Then the blur and the dark come up from the foot, and there is a dark behind the bar too. |
| `blurred` | `boolean` | `true` | Without a picture there is nothing to blur, and it only runs into the page. |
| `card` | `boolean` | `false` | The picture is a card, with an edge of its own to keep. Then the dark stops at the shade there is everywhere else, and does not run into the page. |

<!-- /options -->

## Use

Between a picture and the words on it, over what the picture is in. On a screen's left side, let the picture go on past it by `--space-section`, as the blur does. `Hero` does all of this by itself.

```svelte
<img src={art} alt="" />
<Veil {narrow} />
```

It looks like Everyday Coast's hero, measured from the page as it is drawn. How much and where is `onPicture` in `tokens/materials.ts`, the one place that does not follow the kit's curve.

For a picture that is a `card`, the dark is the shade there is everywhere else, on the kit's own curve. It stops short of the page colour, so the card keeps its edge.
