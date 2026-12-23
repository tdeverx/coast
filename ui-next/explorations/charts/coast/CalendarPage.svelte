<script lang="ts">
  import TearOff from '../kit/calendar/TearOff.svelte'; import Button from '../../../components/Button.svelte'; import { apart, away, plus } from '../kit/calendar/days'; import { calendar, stretch } from './calendar'; import { today } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const back = 14, days = $derived(stretch(calendar(amount), plus(today, -back), 90)); let at = $state(back), pad = $state<TearOff>();
</script>
<div class="chart desk"><TearOff bind:this={pad} {days} {today} bind:at label="A page a day" /><nav><Button actionSize="small" contentSpec={{ icon: 'left', label: 'Day before' }} disabled={!at} onclick={() => pad?.back()} /><Button actionSize="small" contentSpec={{ text: away(apart(days[at].date, today)) }} disabled={at === back} onclick={() => at = back} /><Button actionSize="small" contentSpec={{ icon: 'right', label: 'Tear this page off' }} onclick={() => pad?.next()} /></nav></div>
<style>.desk { width: min(340px, 100%); margin: 24px auto 0; container-type: inline-size; } nav { display: flex; justify-content: center; gap: 8px; margin-top: 34px; }</style>
