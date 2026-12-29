<!-- One that is still ahead of you: its card, and why you would. -->
<script lang="ts">
  import { Stack, Text } from 'coastal';
  import type { WorldTitle } from '#lib/worlds/model.js';
  import { long } from '../card/badges';
  import { daysTo } from './lines';
  import Titled from './Titled.svelte';
  import { many } from '../when';
  let { title, today, words = true }: { title: WorldTitle; today: string; words?: boolean } = $props();
  const days = $derived(title.out ? daysTo(title.out, today) : 0);
  const line = $derived(days > 0 ? `In ${many(days, 'day')}` : [long(title.minutes), title.weight === 'essential' ? 'essential' : title.weight === 'recommended' ? '' : title.weight].filter(Boolean).join(', '));
</script>

<Stack across="wrap" gap="gap"><Titled {title} wide />{#if words}<Stack gap="tight"><Text quiet>{line}</Text>{#if title.item?.overview}<Text as="p" role="read" long lines={3}>{title.item.overview}</Text>{/if}</Stack>{/if}</Stack>
