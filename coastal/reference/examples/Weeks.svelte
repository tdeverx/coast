<script module lang="ts">
  import { kestrel } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { wide: true, with: { only: { lit: ['mon 2030'] } } };
</script>
<script lang="ts">
  import { Weeks } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({ id: label.toLowerCase(), label, line: `${i + 4} Jan` }));
  const times = Array.from({ length: 9 }, (_, i) => { const at = `${19 + Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`; return { id: at.replace(':', ''), label: at }; });
  let picked = $state(['mon 2030', 'wed 2100', 'thu 2030']);
</script>

<Weeks label="When" {days} {times} art={kestrel.wide} from="2030" {picked} onpick={(moment) => (picked = picked.includes(moment) ? picked.filter((one) => one !== moment) : [...picked, moment])} {...options} />
