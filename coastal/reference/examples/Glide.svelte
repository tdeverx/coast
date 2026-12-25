<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: {} };
</script>
<script lang="ts">
  import { Card, Section } from '../../index';
  import { june, saltglass } from '../made-up';
</script>

<Section title="Carry on" glides>
  <Card look="glide" name="Saltglass" art={saltglass.tall} onclick={() => {}} />
  <Card look="glide" name="June" shape="circle" art={june.face} onclick={() => {}} />
</Section>
