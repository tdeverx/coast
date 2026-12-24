# Rise

<!-- options: written by `bun run docs`, from the piece itself -->

What people feel, rising through the picture: shot out of where it was pressed, braked by the air, swaying, and out of focus when it goes. No glass sees it, so none is drawn again for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `all` | `Felt[]` | required | What is on its way, or about to be. One that is new sets off. |
| `you` | `Who` |  | You, for the head behind what you feel. |
| `from` | `(felt: Felt) => { x: number; y: number } \| undefined` | required | Where one sets off, on the screen, in px. |
| `ongone` | `(felt: Felt) => void` | required | It is out of sight. Take it out of `all`. |

<!-- /options -->

# Rise

## Use

Reactions that go up through a film. `Chat` holds one, so this is only for reactions without a chat.

```svelte
<Rise all={felt} {you} from={() => ({ x, y })} ongone={(one) => (felt = felt.filter(({ id }) => id !== one.id))} />
```

- It has a physics of its own, in `materials/rise.ts`: shot out, braked by the air, then floating and swaying. It is not one of the three movements, since nothing opens, closes or changes place.
- The head of whoever feels it stands behind each one. Without a `from` that is yours, so hand it `you`.
- At most 24 at once. The glass does not see them, so it is not drawn again for them.
- With reduced motion they come and go in place.
