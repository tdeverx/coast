<!-- 55. What you unlocked falls down to you and lies there. What is left still hangs up there. Push the pile and it moves. -->
<script lang="ts">
  import { Pile, Stage, game } from '../lib';
  const names = ['Dishonored', 'The Escapist', 'Capturer', 'Vanished', 'Excommunication', 'Child Care', 'Art Dealer', 'Razor Rain', 'Tempest', 'Bodyguard', 'Food Chain', 'Cleaner', 'This Is Mine', 'Harm’s Way', 'Speed of Darkness', 'Hornets’ Nest'], share = [88, 71, 42, 38, 55, 40, 12, 24, 9, 21, 6, 47, 31, 14, 4, 18];
  const says = (at?: number) => (at === undefined ? { big: 'Half of it is yours', line: '16 achievements down here, 16 still up there. The large ones are rare' } : { big: names[at]!, line: `${share[at]}% of all players have it` });
</script>

<Stage no={55} name="The haul" count={16} tall {says}>
  {#snippet children({ h, box, phone, at })}<Pile art={game.wide} {h} {box} {at} up={16} sizes={share.map((n) => (phone ? 24 : 44) + (phone ? 20 : 46) * Math.pow(1 - n / 100, 3))} />{/snippet}
</Stage>
