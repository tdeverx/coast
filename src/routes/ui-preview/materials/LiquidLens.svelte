<script lang="ts">
  import { onMount, untrack, type Snippet } from 'svelte';
  import { moveSpecimen } from '#lib/ui/materials/move-specimen.js';
  import { defaults, mountLens } from '#lib/ui/materials/liquid-lens.js';
  import { useCanvas, type WorkspaceParts } from '../workspace';
  import { paintPattern } from '../pattern';
  import { useClient } from '#lib/ui/client-context.js';
  import Button from '#lib/ui/components/Button.svelte';
  import PreviewSelect from '#lib/ui/cards/editor/PreviewSelect.svelte';
  import Toggle from '#lib/ui/components/Toggle.svelte';

  let {layout, picker, radius = $bindable(100)}: {radius?: number; layout: Snippet<[WorkspaceParts]>; picker: Snippet<[{heading:Snippet}]>} = $props();
  const helpId = $props.id();
  const background = useCanvas();
  const feedback = useClient().feedback;
  let options = $state({...defaults});
  // liquidGL's helper encodes the tint amount as an eight-bit CSS alpha channel.
  const tintAlpha = $derived(Math.round(options.dye * 255) / 255);
  const renderOptions = $derived({...options, dye: tintAlpha});
  const configuration = $derived(JSON.stringify({material: 'liquid-lens', radius, options: renderOptions}, null, 2));
  let showConfiguration = $state(false);

  async function copySettings() {
    try {
      await navigator.clipboard.writeText(configuration);
      showConfiguration = false;
      feedback.notify('Liquid lens settings copied.');
    } catch {
      showConfiguration = true;
    }
  }

  const looks = [
    { id: 'reference', label: 'liquidGL optics', settings: {} },
    { id: 'balanced', label: 'Balanced', settings: { dispersion: 0.15, zoom: 1.06, dye: 0.08, tint: '#8baeff' } },
    { id: 'frosted', label: 'Frosted', settings: { frost: 6, dispersion: 0, zoom: 1, depth: 0.04, dye: 0 } },
    { id: 'clear', label: 'Clear', settings: { dispersion: 0.15, depth: 0.06 } },
    { id: 'prism', label: 'Prismatic', settings: { dispersion: 0.7, depth: 0.12, bevel: 0.20, zoom: 1.06, dye: 0.08, tint: '#8baeff' } }
  ];
  const opticalKeys = ['frost', 'refraction', 'bevel', 'depth', 'dispersion', 'zoom', 'specular', 'dye', 'tint'] as const;
  const look = $derived(looks.find(item => {
    const recipe = {...defaults, ...item.settings};
    return opticalKeys.every(key => options[key] === recipe[key]);
  })?.id ?? 'custom');
  function changeLook(id: string) {
    const selected = looks.find(item => item.id === id);
    if (!selected) return;
    const recipe = {...defaults, ...selected.settings};
    options = {...options, ...Object.fromEntries(opticalKeys.map(key => [key, recipe[key]]))};
  }
  const optics = [
    ['refraction','Refraction',0,0.1], ['bevel','Bevel width',0,0.5],
    ['depth','Bevel depth',0,0.2], ['dispersion','Chromatic aberration',0,1],
    ['zoom','Magnification',0.001,3]
  ] as const;
  const surface = [['frost','Frost',0,10], ['dye','Tint strength',0,1]] as const;
  const tilt = [['tiltFactor','Tilt angle',0,25], ['tiltEase','Tilt easing',0,1000]] as const;
  const capture = ['resolution','Capture resolution',0.5,3] as const;
  const corners = ['radius','Corner radius',0,100] as const;
  type Slider = (typeof optics | typeof surface | typeof tilt)[number] | typeof capture | typeof corners;
  function percent(value: number, min: number, max: number) {
    return Math.round((value - min) * 200 / (max - min)) / 2;
  }
  function changeSlider([key,,min,max]: Slider, tick: number) {
    let native = Number((min + (max - min) * tick / 100).toFixed(8));
    // Keep exact preset values reachable, e.g. neutral 1× magnification is between grid points.
    if (key === 'zoom') {
      for (const look of looks) {
        const zoom = look.settings.zoom ?? defaults.zoom;
        if (percent(zoom, min, max) === tick) { native = zoom; break; }
      }
    }
    if (key === 'radius') radius = native;
    else options[key] = native;
  }
  let stage = $state<HTMLDivElement>(), pane = $state<HTMLCanvasElement>();
  let renderer = $state.raw<ReturnType<typeof mountLens>>();
  let geometry = $state({ x: 0, y: 0, width: 0, height: 0 });
  let ratio = $state(1), resetKey = $state(0);
  let left = $state(0), top = $state(0);
  function positioned(x: number, y: number) { left = x; top = y; }
  let pointer = {x: 0.5, y: 0.5};
  let angles = $state({x:0, y:0});
  let tiltFrom = {x:0, y:0}, tiltStart = 0, tiltDuration = 0;
  let inside = false;
  let frame = 0;
  let phase = $state(0);
  let visible = $state(false), foreground = $state(false);
  $effect(() => {
    if (!pane) return;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(pane);
    return () => observer.disconnect();
  });
  let reduce = $state(false), opaque = $state(false);
  let lensBox = $state<ReadonlyArray<ResizeObserverSize>>([]);
  const lensWidth = $derived(lensBox[0]?.inlineSize ?? 0);
  const lensHeight = $derived(lensBox[0]?.blockSize ?? 0);
  const clamp = (n:number) => Math.min(1, Math.max(0,n));
  onMount(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
    const sync = () => { reduce = motion.matches; opaque = contrast.matches; };
    const density = () => { ratio = Math.min(2,window.devicePixelRatio || 1); };
    const visibility = () => { foreground = document.visibilityState === 'visible'; };
    sync(); density(); visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('resize',density);
    motion.addEventListener('change',sync); contrast.addEventListener('change',sync);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('resize',density);
      motion.removeEventListener('change',sync);contrast.removeEventListener('change',sync);
      cancelAnimationFrame(frame);
    };
  });
  $effect(() => {
    const canvas = pane;
    if (!canvas || opaque) return;
    const initialize = () => { renderer = mountLens(canvas); };
    const lost = (event:Event) => { event.preventDefault(); renderer = undefined; };
    initialize();
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',initialize);
    return () => {
      canvas.removeEventListener('webglcontextlost',lost);
      canvas.removeEventListener('webglcontextrestored',initialize);
      renderer?.destroy(); renderer = undefined;
    };
  });
  $effect(() => {
    const surface = background.surface;
    const area = stage;
    if (!surface || !area) return;
    function measure() {
      const pageBounds = surface!.getBoundingClientRect();
      const stageBounds = area!.getBoundingClientRect();
      geometry = { x: stageBounds.left - pageBounds.left, y: stageBounds.top - pageBounds.top,
        width: pageBounds.width, height: pageBounds.height };
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(surface);
    observer.observe(area);
    function scrolled(event: Event) {
      const target = event.target;
      if (target === window || target === document || (target instanceof Element && (target.contains(area!) || target.contains(surface!)))) measure();
    }
    window.addEventListener('scroll', scrolled, {capture: true, passive: true});
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', scrolled, true);
    };
  });
  let snapshot: HTMLCanvasElement | undefined;
  const sceneWidth = $derived(geometry.width), sceneHeight = $derived(geometry.height);
  const activeMotion = $derived(!reduce && visible && foreground);
  const tiltEnabled = $derived(options.tilt && !options.draggable && activeMotion);
  const animateHighlights = $derived(Boolean(renderer) && activeMotion && options.animate && options.specular);
  // An idle lens only advances the light. Pointer physics wake on input and sleep once settled.
  let interactionPending = false;
  let highlightTime = 0;
  $effect(() => {
    if (animateHighlights) {
      highlightTime = performance.now();
      untrack(schedule);
    }
  });
  const captureDensity = $derived(renderer && sceneWidth && sceneHeight ? Math.min(
    options.resolution, renderer.textureLimit / Math.max(sceneWidth, sceneHeight)
  ) : options.resolution);
  $effect(() => {
    background.revision;
    if (!renderer || !background.surface || !sceneWidth || !sceneHeight) return;
    const density = captureDensity;
    let texture = background.surface;
    if (texture.width !== Math.round(sceneWidth * density) || texture.height !== Math.round(sceneHeight * density)) {
      snapshot ??= document.createElement('canvas');
      untrack(() => paintPattern(snapshot!, sceneWidth, sceneHeight, background.appearance, density));
      texture = snapshot;
    }
    renderer.upload(texture);
    untrack(draw);
  });
  $effect(() => {
    if (!pane || !renderer || !background.surface || !options.fade || reduce) return;
    const animation = pane.parentElement!.animate([{opacity: 0}, {opacity: 1}], {duration: 1000});
    return () => animation.cancel();
  });
  function draw() {
    if (!lensWidth || !lensHeight || !geometry.width || !geometry.height) return;
    renderer?.draw({
      size: [lensWidth, lensHeight],
      sceneSize: [geometry.width, geometry.height],
      center: [geometry.x + left + lensWidth / 2, geometry.y + top + lensHeight / 2],
      tiltAngles: tiltEnabled ? [angles.x, angles.y] : [0, 0],
      phase,
      pixelRatio: ratio,
      radius, options: renderOptions
    });
  }
  $effect(draw);
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(advance);
  }
  function advance(now: number) {
    frame = 0;
    if (animateHighlights && now - highlightTime >= 1000 / 30) {
      phase += (now - highlightTime) / 1000;
      highlightTime = now;
    }
    let moving = false;
    if (interactionPending && tiltEnabled) {
      const progress = tiltDuration ? clamp((now - tiltStart) / tiltDuration) : 1;
      const ease = 1 - (1 - progress) ** 3;
      const x = inside ? (1 - pointer.y * 2) * options.tiltFactor : 0;
      const y = inside ? (pointer.x * 2 - 1) * options.tiltFactor : 0;
      angles = {x:tiltFrom.x + (x - tiltFrom.x) * ease, y:tiltFrom.y + (y - tiltFrom.y) * ease};
      moving = progress < 1;
    }
    interactionPending = moving;
    if (moving || animateHighlights) frame = requestAnimationFrame(advance);
  }
  function startTilt() {
    tiltFrom = {...angles};
    tiltStart = performance.now();
    tiltDuration = options.tiltEase;
  }
  function move(event: PointerEvent) {
    if (!event.isPrimary || !tiltEnabled || !stage || !lensWidth || !lensHeight) return;
    const box = stage.getBoundingClientRect();
    pointer = {x:clamp((event.clientX - box.left - left) / lensWidth), y:clamp((event.clientY - box.top - top) / lensHeight)};
    if (!inside) {
      inside = true;
      startTilt();
    }
    interactionPending = true;
    schedule();
  }
  function leave() {
    if (!inside) return;
    inside = false;
    startTilt();
    interactionPending = true;
    schedule();
  }
  $effect(() => {
    if (!tiltEnabled) {
      angles = {x:0, y:0};
      inside = false;
      interactionPending = false;
      if (!animateHighlights) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
  });
  function reset() {
    phase = 0;
    highlightTime = performance.now();
    options = {...defaults};
    radius = 100;
    resetKey++;
    showConfiguration = false;
    leave();
    pointer = {x: 0.5, y: 0.5};
  }
</script>

{#snippet canvas()}
  <div class="material-board" bind:this={stage}>
    <span class="sr-only" id={helpId}>Drag or use the arrow keys to move the lens. Home centers it.</span>
    <button type="button" class="lens material-specimen" bind:borderBoxSize={lensBox} class:fallback={!renderer} class:opaque class:draggable={options.draggable} class:shadow={options.shadow}
      aria-label={options.draggable ? 'Move liquid lens' : 'Liquid lens'} aria-describedby={options.draggable ? helpId : undefined}
      use:moveSpecimen={{enabled:options.draggable,resetKey,onposition:positioned}}
      style:--tint={options.dye ? options.tint : 'white'} style:--dye={(options.dye ? Math.max(0.04,tintAlpha) : 0.07)*100+'%'}
      style:transform={tiltEnabled ? `perspective(800px) rotateX(${angles.x}deg) rotateY(${angles.y}deg)` : undefined}
      onpointerenter={move} onpointerdown={move} onpointermove={move} onpointerup={event=>{if(event.pointerType !== 'mouse') leave();}} onlostpointercapture={event=>{if(event.pointerType !== 'mouse') leave();}}
      onpointercancel={leave} onpointerleave={leave}>
      <canvas bind:this={pane} aria-hidden="true"></canvas>
    </button>
  </div>
{/snippet}
{#snippet slider(item: Slider, disabled: boolean)}
  {@const [key, label, min, max] = item}
  {@const native = key === 'radius' ? radius : options[key]}
  {@const value = percent(native, min, max)}
  <label class="field">
    <span>{label}<output title={`Renderer value ${native}`}>{value}%</output></span>
    <input type="range" min="0" max="100" step="0.5" aria-label={label} aria-valuetext={value+'%'} {disabled} {value}
      oninput={event => changeSlider(item, event.currentTarget.valueAsNumber)} />
  </label>
{/snippet}
{#snippet toggle(key: 'specular'|'animate'|'shadow'|'tilt'|'draggable'|'fade', label: string, disabled = false)}
  <Toggle {label} class="menu-row" {disabled} bind:checked={options[key]}><span>{label}</span></Toggle>
{/snippet}
{#snippet inspector()}
  <p class="small muted" data-approval="unapproved">Experimental · {opaque ? 'Solid surface' : renderer ? 'WebGL' : 'CSS fallback'}</p>
  <div class="controls">
    <PreviewSelect label="Look" value={look} options={look === 'custom' ? [...looks, {id: 'custom', label: 'Custom'}] : looks}
      onchange={changeLook} topLayer disabled={opaque} />
    <fieldset><legend>Optics</legend>
      {#each optics as item}{@render slider(item, !renderer)}{/each}
    </fieldset>
    <fieldset><legend>Surface</legend>
      {@render slider(corners, false)}
      {#each surface as item}{@render slider(item, item[0] === 'dye' ? opaque : !renderer)}{/each}
      <label><span>Tint color</span><input type="color" disabled={opaque} bind:value={options.tint} /></label>
      {@render toggle('specular', 'Specular highlights', !renderer)}
      {@render toggle('animate', 'Animate highlights', !renderer || reduce || !options.specular)}
      {@render toggle('shadow', 'Drop shadow')}
    </fieldset>
    <fieldset><legend>Interaction</legend>
      {@render toggle('draggable', 'Draggable lens')}
      {@render toggle('tilt', 'Pointer tilt', reduce || options.draggable)}
      {#if options.draggable}<p class="small muted">Turn off dragging to try pointer tilt.</p>{/if}
      {#each tilt as item}{@render slider(item, !options.tilt || options.draggable || reduce)}{/each}
    </fieldset>
    <fieldset><legend>Capture</legend>
      {@render slider(capture, !renderer)}
      {#if renderer && captureDensity < options.resolution}
        <p class="small muted">Effective capture is {captureDensity.toFixed(2)}× at this canvas size.</p>
      {/if}
      {@render toggle('fade', 'Fade in lens', !renderer || reduce)}
    </fieldset>
    <div class="row">
      <Button emphasis="subtle" onclick={reset}>Reset lens</Button>
      <Button emphasis="subtle" onclick={copySettings}>Copy settings</Button>
    </div>
    {#if showConfiguration}
      <label class="field"><span>Copy settings manually</span><textarea readonly rows="6" value={configuration}></textarea></label>
    {/if}
  </div>
{/snippet}
{@render layout({title:'Liquid lens',canvas,inspector,browser:picker})}
<style>
  .lens canvas {display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}
  .lens {position:absolute; padding:0; border:0; background:transparent; overflow:visible; appearance:none; }
  .lens.shadow {box-shadow:0 10px 30px rgb(0 0 0 / 10%),0 0 0 0.5px rgb(0 0 0 / 5%);}
  .lens.fallback {backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);background:color-mix(in srgb,var(--tint) var(--dye),transparent);border:1px solid color-mix(in srgb,var(--white) 40%,transparent);}
  .lens.fallback canvas {visibility:hidden;}
  .lens.opaque {background:var(--surface);backdrop-filter:none;-webkit-backdrop-filter:none;border:1px solid var(--line);}
  .controls,.controls label {display:grid;gap:var(--auth-action-gap);}
  fieldset {display:grid;gap:var(--auth-gap);border:0;padding:0;margin:0;min-width:0;}
  legend {padding:0;margin-bottom:var(--auth-action-gap);font-weight:var(--weight-semibold);}
  .controls {gap:var(--auth-gap);}
  .controls label > span {display:flex;justify-content:space-between;gap:var(--auth-gap);}
  output {color:var(--muted);font-variant-numeric:tabular-nums;}
  input[type=range] {width:100%;height:24px;cursor:pointer;}
  .controls label:has(input:disabled) {opacity:var(--control-disabled-opacity);}
</style>
