<!-- A few steps of one number, each a piece that is really made with it. -->
<script lang="ts">
  import { Icon, Surface, Text, type Finish, type Slot, type Theme } from '../../coastal';
  import { Themed } from '../../coastal';
  let { label, now, plain = false, theme, of: slot, options, on, onpick }: { label: string; /** The number as it stands, which need not be one of the steps. */ now?: string; /** Drawn without glass, which costs nothing: for colours, of which there are many. */ plain?: boolean; theme: Theme; of: Slot; options: { name: string; change: Partial<Finish> }[]; on: number; onpick: (change: Partial<Finish>) => void } = $props();
  const made = (change: Partial<Finish>): Theme => { const one = { ...theme[slot], ...change, ...(plain ? { kind: 'plain', opacity: 60, blur: 0 } as const : {}) }; return { ...theme, primary: one, secondary: one }; };
</script>

<div class="steps" role="radiogroup" aria-label={label}>
  <Text role="small" quiet>{now ? `${label} ${now}` : label}</Text>
  <div class="row" class:few={options.length < 6}>{#each options as { name, change }, i (name)}<div class="step"><Themed theme={made(change)}><Surface material={slot === 'secondary' ? 'glass' : 'clear'} shape="corner" tells={{ role: 'radio', checked: i === on, ticked: true }} label={`${label} ${name}`} onclick={() => onpick(change)}><span class="in">{#if i === on}<Icon name="check" />{:else}<Text role="small">{name}</Text>{/if}</span></Surface></Themed></div>{/each}</div>
</div>

<style>
  .steps { display: grid; gap: var(--space-nest); min-width: 0; }
  .row { display: flex; flex-wrap: wrap; gap: var(--space-nest); }
  .step { flex: 1; min-width: var(--height-row); }
  .few .step { min-width: 0; }
  .few { flex-wrap: nowrap; }
  .in { display: grid; place-items: center; width: 100%; }
</style>
