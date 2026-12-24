# Veil

<!-- options: written by `bun run docs`, from the piece itself -->

The blur and the dark that words on a picture stand on, as in Everyday Coast's hero. It covers the picture it lies over. Under the words the picture keeps its light and only loses its detail, and on the other side it runs into the page. The place for it goes on past the screen on the left by `--space-section`, so the blur has something real to blur there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `narrow` | `boolean` | `false` | The words are as wide as the picture. Then the blur and the dark come up from the foot, and there is a dark behind the bar too. |
| `blurred` | `boolean` | `true` | Without a picture there is nothing to blur, and it only runs into the page. |

<!-- /options -->

## Use

Between a picture and the words on it, in the same place as the picture. That place goes on past the left of the screen by `--space-section`. `Hero` does all of this by itself.

```svelte
<img src={art} alt="" />
<Veil {narrow} />
```

It looks like Everyday Coast's hero, measured from the page as it is drawn. How much and where is `onPicture` in `tokens/materials.ts`, the one place that does not follow the kit's curve.
