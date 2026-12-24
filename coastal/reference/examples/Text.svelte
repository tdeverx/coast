<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { words: 'Night Ferry' }, same: ['as'], with: { long: { words: 'More than a line or two, like an explanation, so it never gets wider than reads well, however much room there is.' }, lines: { words: 'More than a line or two, like an explanation, so it never gets wider than reads well, however much room there is.' }, counts: { words: '1:25:27' } }, more: [{ title: 'as', all: { pre: { as: 'pre', role: 'small', words: '<Text as="pre">\n  …\n</Text>' } } }] };
</script>
<script lang="ts">
  import { Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { words, ...rest } = $derived(options);
</script>

<Text {...rest}>{words}</Text>
