<!-- Who makes Coast, what it is built on, where its facts come from, and what that does not mean. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../../coastal';
  import { groups, repository } from './credits';
</script>

<Stack>
  {#each groups as { title, message, from } (title)}
    <Cells {title} {message}>{#each from as { name, icon, line, href } (name)}<Cell {icon} label={name} {line} {href} away />{/each}</Cells>
  {/each}
  <Cells title="Licence" message="Coast is free software: you may use it, change it and pass it on under the same terms. It comes without any warranty.">
    <Cell icon="file" label="AGPL 3.0" href="{repository}/blob/main/LICENSE" away />
    <Cell icon="list" label="Notices" line="From everyone whose work is in it" href="{repository}/blob/main/THIRD_PARTY_NOTICES.md" away />
  </Cells>
</Stack>
