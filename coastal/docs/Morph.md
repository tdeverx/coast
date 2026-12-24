# Morph

<!-- options: written by `bun run docs`, from the piece itself -->

One piece of glass that opens into several. The first is always there, the rest grow out of it and go back in. It moves with push.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `pieces` | `Snippet[]` | required | A surface each. The first one stays. |
| `material` | `'glass' \| 'clear'` | `'glass'` |  |
| `down` | `boolean` | `false` | One under the other instead of side by side. |
| `left` | `boolean` | `false` | They break off to the left, and the first stays exactly where it is. For something at the right edge. |
| `width` | `number` | `$bindable(0)` | How wide the first one is by itself, to pass on to what stands beside it when closed. |

<!-- /options -->

## Use

One button that opens into a few. Give it a snippet for each surface, the button that opens it first.

```svelte
<Morph {open} pieces={[more, search, layers]} />
```

What is folded away cannot be pressed or tabbed to.

At the right edge use `left`: the first piece stays exactly where it is, and the rest break off from it to the left and end up whole on their own.

```svelte
<Bar bind:width={together}>{#snippet end()}<Morph open={hub} left bind:width={alone} pieces={[pill, settings, activity]} />{/snippet}</Bar>
```

`width` is the first piece by itself, for what stands beside it while closed. The room all of them take is the `width` of the `Bar`.
