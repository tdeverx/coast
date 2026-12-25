<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, more: [{ title: 'made of', all: { Pictures: {}, 'One picture': { whole: true } } }] };
</script>
<script lang="ts">
  import { Bars, Widget } from '../../charts';
  import { bars } from '../made-up-days';
  import { ferry } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { whole, ...rest } = $derived(options);
</script>

<Widget live name="This week" says="9h 40m" note="this week" from={9} to={15} at={options.on} onat={(at) => change('on', at)}><Bars {...rest} {bars} art={whole ? ferry.wide : undefined} /></Widget>
