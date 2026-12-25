# Fits

<!-- options: written by `bun run docs`, from the piece itself -->

What fits in the time someone has. Clear glass slides over how long that is, and everything short enough is whole. The rest goes under the shade.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `Fit[]` | required | The shortest first. Four fill it. |
| `spans` | `{ value: string; label: string; minutes: number }[]` | required | How long someone can have, the shortest first: a word for each and its minutes. |
| `value` | `string` | required | Which of those is chosen. |
| `says` | `(minutes: number) => string` | required | How long something takes, in words, from its minutes. |
| `label` | `string` | required | For a screen reader. |
| `onpress` | `(thing: Fit) => void` |  | One that fits was pressed. |

<!-- /options -->

## Use

For the question what there is time for tonight. It grew out of the glass that slides between choices. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget bare name="Time for" says="Half an hour" note="Emberline and Saltglass fit"><Fits {things} {spans} bind:value says={nice} label="How long you have" {onpress} /></Widget>
```

- Slide or press how long you have. What takes longer goes under the shade, as in every chart, and cannot be pressed.
- Four things fill it, and it wants the room of a big widget.
