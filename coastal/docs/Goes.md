# Goes

<!-- options: written by `bun run docs`, from the piece itself -->

Someone's picture on its way from one place to another and back: one picture, so it is never in both. Over all glass, or it would go out of focus under it. While it is out it is really there, in the piece it went to. This one is only seen on the way.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `face` | `Pick<ComponentProps<typeof Avatar>, 'name' \| 'art' \| 'status' \| 'pinned'>` | required | Whose it is, as it looks in both places. |
| `out` | `boolean` | required | It belongs over there now. |
| `from` | `() => HTMLElement \| null \| undefined` | required | The two places. They are asked with every step, since either may move meanwhile. |
| `to` | `() => HTMLElement \| null \| undefined` | required |  |
| `hides` | `boolean` | `false` | Hides the one it comes from as well, for as long as this is there. |
| `onback` | `() => void` | required | It is back where it came from. |

<!-- /options -->


## Use

One picture that belongs to two places, like a friend on the [Rail](Rail.md) and the same friend at the top of their page. Put it in while the picture is over there or on its way, next to both places and over them, and take it out when `onback` says it is back.

```svelte
{#if away}<Goes face={june} out={open} from={() => list} to={() => page} onback={() => (away = false)} />{/if}
```

It hides the picture it goes to until it has arrived, and shows it again when it goes. The one it comes from is hidden too with `hides`. Leave that out when something takes its place, like the button that brings it back.

Both places may move or change size meanwhile. If one is gone, it goes to where that was last. Turned round halfway, it carries on from where it is.
