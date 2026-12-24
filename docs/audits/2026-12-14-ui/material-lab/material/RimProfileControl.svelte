<script lang="ts">
  let { label = 'thickness', value, oninput }: {
    label?: string;
    value: number;
    oninput: (value: number) => void;
  } = $props();
  const direction = $derived(value < 0 ? 'soft' : 'sharp');
</script>

<label title="Changes how the rim rolls off, not its width or peak refraction.">
  <span>{label} <output>{value === 0 ? 'original' : Math.abs(value) + '% ' + direction}</output></span>
  <input type="range" min="-100" max="100" step="1" {value}
    aria-label={label}
    aria-valuetext={value === 0 ? 'original' : Math.abs(value) + ' percent towards ' + (value < 0 ? 'soft roll' : 'sharp cut')}
    oninput={(event) => oninput(event.currentTarget.valueAsNumber)} />
  <span class="scale" aria-hidden="true"><span>soft roll</span><span>original</span><span>sharp cut</span></span>
</label>

<style>
  label { display: grid; gap: 4px; width: min(205px, 100%); color: #dbe4ef; }
  label > span { display: flex; justify-content: space-between; gap: 10px; }
  input { font: inherit; width: 100%; margin-inline: 0; }
  output { color: #a9b6c6; font-variant-numeric: tabular-nums; }
  .scale { color: #a6b6c6; font-size: 11px; }
</style>
