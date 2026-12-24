# Highlight

<!-- options: written by `bun run docs`, from the piece itself -->

A lit spot in the glass that glides to whatever you point at or tab to. Goes inside a glass surface that holds things you can press.

No options.

<!-- /options -->

## Use

A row of choices on one piece of glass. It finds the things you can press by itself.

```svelte
<Surface material="glass" shape="round" nest>
  <Highlight />
  <Surface shape="round" onclick={one}><Text>One</Text></Surface>
</Surface>
```
