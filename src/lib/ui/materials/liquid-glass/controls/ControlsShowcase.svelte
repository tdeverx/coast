<script lang="ts">
  import GlassButton from './GlassButton.svelte';
  import GlassSwitch from './GlassSwitch.svelte';
  import GlassSlider from './GlassSlider.svelte';
  import GlassSegmented from './GlassSegmented.svelte';
  import GlassSegmentedItem from './GlassSegmentedItem.svelte';
  import GlassPageControl from './GlassPageControl.svelte';
  import GlassColorPicker from './GlassColorPicker.svelte';

  let count = $state(0);
  let on = $state(true);
  let level = $state(60);
  let period = $state('week');
  let page = $state(4);
  let color = $state('#e56c37');
</script>

<section class="control-grid" aria-label="liquid glass controls">
  <div class="demo-tile">
    <h3>button</h3>
    <div class="pair">
      <GlassButton onclick={() => count++}>regular</GlassButton>
      <GlassButton material="clear" specular onclick={() => count++}>clear</GlassButton>
    </div>
    <output aria-live="polite">{count} presses</output>
  </div>
  <div class="demo-tile">
    <h3>switch</h3>
    <GlassSwitch aria-label="Enable preview" checked={on} onCheckedChange={(v) => on = v} />
    <output>{on ? 'on' : 'off'} · drag or toggle</output>
  </div>
  <div class="demo-tile">
    <h3>slider</h3>
    <GlassSlider aria-label="Preview level" value={level} step={5} ticks tint="#84e0df" onValueChange={(v) => level = v} />
    <output>{level}% · drag the thumb or click the track</output>
  </div>
  <div class="demo-tile">
    <h3>segmented</h3>
    <GlassSegmented kind="radio" aria-label="Preview period" value={period} onValueChange={(v) => period = v}>
      <GlassSegmentedItem value="day">day</GlassSegmentedItem>
      <GlassSegmentedItem value="week">week</GlassSegmentedItem>
      <GlassSegmentedItem value="month">month</GlassSegmentedItem>
    </GlassSegmented>
    <output>{period} · drag across the segments</output>
  </div>
  <div class="demo-tile">
    <h3>page control</h3>
    <GlassPageControl aria-label="Preview page" count={12} maxVisible={7} value={page} onValueChange={(v) => page = v} />
    <output>{page + 1} / 12 · scrub or use arrow keys</output>
  </div>
  <div class="demo-tile">
    <h3>color picker</h3>
    <GlassColorPicker aria-label="Preview color" size={150} value={color} onValueChange={(v) => color = v} />
    <output>{color} · hold to lift the lens</output>
  </div>
</section>

<style>
  .control-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(225px, 100%),1fr)); gap: 12px; }
  .demo-tile { display: grid; align-content: start; justify-items: start; gap: 13px; padding: 17px; border-radius: 16px;
    background: linear-gradient(140deg,#26324b,#163235 80%); border: 1px solid #ffffff24; min-height: 150px; }
  h3 { margin: 0; font-size: 17px; }
  output { color: #ccdde2; font-size: 13px; }
  .pair { display: flex; flex-wrap: wrap; gap: 12px; }
  .demo-tile :global([data-lg-slider]) { width: 100%; }
</style>
