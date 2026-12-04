import './overlay.css';
import {createAtmosphere} from './atmosphere.mjs';
import {createFinishes} from './finishes.mjs';
import {createHeroHeat} from './hero-heat.mjs';
import {createWeather} from './particles.mjs';
import {createPointerBrush} from './pointer-brush.mjs';
import {createRain} from './rain.mjs';
import {observeTargets} from './targets.mjs';
import {setWindPaused} from './wind.mjs';

export function mountSeasonalEffects(initial) {
  const controller = new AbortController(), {signal} = controller;
  function layer(className) {
    const el = document.createElement('div');
    el.className = className;
    el.setAttribute('aria-hidden','true');
    el.inert = true;
    return el;
  }
  const atmosphere = layer('coast-seasonal-atmosphere');
  const foreground = layer('coast-seasonal-overlay');
  let stage, heat;
  let atmosphereEnabled = initial.look !== 'none';
  let sceneChange = 0;
  function positionAtmosphere() {
    if (!atmosphereEnabled) return;
    const main = document.getElementById('main-content');
    if (!main) return;
    const host = main.querySelector(':scope > [data-seasonal-presentation]') ?? main;
    if (host === stage) return;
    if (stage) delete stage.dataset.seasonalStage;
    stage = host;
    host.dataset.seasonalStage = 'page';
    host.prepend(atmosphere);
    heat?.refresh();
  }
  function detachAtmosphere() {
    if (stage) delete stage.dataset.seasonalStage;
    stage = undefined;
    atmosphere.remove();
  }
  async function finishAtmosphereExit(change) {
    // The last look can finish its existing fade. A new look reuses the same canvas.
    if (!mix.paused && !motion.matches && !document.hidden) {
      const fades = atmosphere.getAnimations({subtree:true});
      await Promise.allSettled(fades.map(fade => fade.finished));
    }
    if (sceneChange === change && !atmosphereEnabled) detachAtmosphere();
  }
  positionAtmosphere();
  window.addEventListener('coast:seasonal-scene', positionAtmosphere, {signal});
  function canvas(host, name) {
    const el = document.createElement('canvas');
    el.width = el.height = 1;
    el.dataset.layer = name;
    host.append(el);
    return el;
  }
  const skyCanvas = canvas(atmosphere,'atmosphere');
  const particleAir = canvas(foreground,'particles'), rainAir = canvas(foreground,'rain');
  const piles = canvas(foreground,'buildup'), water = canvas(foreground,'water');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = createAtmosphere(skyCanvas, signal);
  const weather = createWeather(piles, particleAir);
  const rain = createRain(rainAir, water);
  const finishes = createFinishes();
  let mix, targets, brush;
  let targetScope = 'none', tracked = [], trackedTrims = [], particleContacts = false, rainContacts = false;
  let modals = [...document.querySelectorAll('dialog:modal')];
  let coveredDialogs = [];
  function bringToFront(dialog) {
    if (!dialog?.matches(':modal')) return;
    modals = modals.filter(item => item !== dialog);
    modals.push(dialog);
  }
  bringToFront(document.activeElement?.closest('dialog'));
  function positionForeground() {
    modals = modals.filter(dialog => dialog.isConnected && dialog.matches(':modal'));
    const sidebar = mix?.behindSidebar !== false ? modals.findIndex(dialog => dialog.matches('.sidebar-dialog')) : -1;
    const covered = sidebar < 0 ? [] : modals.slice(sidebar);
    const coverageChanged = covered.length !== coveredDialogs.length || covered.some((dialog,i) => dialog !== coveredDialogs[i]);
    coveredDialogs = covered;
    // The sidebar blur is a page layer. Air belongs below it until the drift-over-sidebar option is chosen.
    const parent = sidebar < 0 ? modals.at(-1) ?? document.body : document.body;
    if (parent !== foreground.parentElement || coverageChanged) brush?.clear();
    if (parent !== foreground.parentElement) parent.append(foreground);
    if (coverageChanged) targets?.refresh();
  }
  const acceptsSurface = element => !coveredDialogs.length || (!coveredDialogs.some(dialog => dialog.contains(element))
    && !element.closest(':popover-open'));
  positionForeground();
  const modalObserver = new MutationObserver(records => {
    let changed = !foreground.isConnected || modals.some(dialog => !dialog.isConnected);
    for (const record of records) {
      if (record.type !== 'attributes' || !(record.target instanceof HTMLDialogElement)) continue;
      bringToFront(record.target);
      changed = true;
    }
    if (changed) positionForeground();
  });
  modalObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('close',positionForeground,{capture:true,signal});
  brush = createPointerBrush(() => !!mix?.pointer && !coveredDialogs.length && !motion.matches && !mix.paused && !document.hidden
    && mix.intensity > 0 && (mix.rain !== 'off' || mix.rain2 !== 'off' || mix.material !== 'none' || mix.second !== 'none' || mix.header !== 'none'),
  stroke => {
    stroke.modal = modals.at(-1) ?? null;
    weather.pushPointer(stroke);
    rain.pushPointer(stroke);
  }, signal);

  function setSurfaces(elements, trims) {
    tracked = elements; trackedTrims = trims;
    const decorated = mix.header === 'none' ? [] : trims;
    weather.setSurfaces(particleContacts ? elements : decorated, decorated);
    rain.setSurfaces(rainContacts ? elements : []);
    finishes.setSurfaces(elements);
  }
  function refreshTargets(headerChanged) {
    const particles = weather.usesSurfaces(), drops = rain.usesSurfaces();
    const scope = mix.intensity === 0 ? 'none'
      : particles || drops ? 'contacts' : mix.finish !== 'none' ? 'all' : mix.header !== 'none' ? 'header' : 'none';
    const contactsChanged = particles !== particleContacts || drops !== rainContacts;
    particleContacts = particles; rainContacts = drops;
    if (scope !== targetScope) {
      targets?.destroy();
      targetScope = scope;
      targets = scope === 'none' ? undefined : observeTargets(scope, setSurfaces,
        root => { weather.geometryChanged(root); rain.geometryChanged(root); },
        (el, active) => { weather.motionChanged(el,active); rain.motionChanged(el,active); }, acceptsSurface);
      if (scope === 'none' || scope === 'header') {
        const trims = scope === 'header' ? trackedTrims : [];
        setSurfaces(trims, trims);
        return;
      }
    }
    // A change from rain to falling leaves can reuse the same visible targets.
    if (contactsChanged || headerChanged) setSurfaces(tracked,trackedTrims);
  }
  function updatePointer() {
    brush.clear();
    const controls = {pointer: mix.pointer && !mix.paused && !motion.matches};
    weather.setInteraction(controls); rain.setInteraction(controls);
  }
  function updateMotion() {
    updatePointer();
    const paused = motion.matches || mix.paused;
    setWindPaused(paused || document.hidden);
    weather.setPaused(paused); rain.setPaused(paused); sky.setPaused(paused);
    heat?.configure(mix.intensity/100,paused);
  }
  function update(next) {
    const previous = mix;
    const changed = (...keys) => keys.some(key => next[key] !== previous?.[key]);
    mix = next;
    if (changed('behindSidebar')) positionForeground();
    if (changed('direction','strength','gusts')) {
      const wind = {direction:next.direction, strength:next.strength, gusts:next.gusts};
      weather.setWind(wind); rain.setWind(wind); sky.setWind(wind);
    }
    if (changed('paused')) updateMotion();
    else if (changed('pointer')) updatePointer();
    if (changed('rain','rain2','material','second','header') || (changed('intensity') && !next.intensity)) brush.clear();
    if (changed('accumulate')) weather.toggleAccumulation(next.accumulate);
    if (changed('precipitation','particles')) {
      weather.setAmounts(next.precipitation / 100, next.particles / 100); rain.setAmount(next.precipitation / 100);
    }
    if (changed('intensity')) {
      const intensity = next.intensity / 100;
      atmosphere.hidden = foreground.hidden = !intensity;
      weather.setIntensity(intensity); rain.setIntensity(intensity); sky.setIntensity(intensity); finishes.setIntensity(intensity);
    }
    if (changed('rain','rain2','material','second')) {
      const count = Number(next.rain !== 'off') + Number(next.rain2 !== 'off') + Number(next.material !== 'none') + Number(next.second !== 'none');
      weather.setLoad(count); rain.setLoad(count);
    }
    if (changed('surface')) rain.setSurface(next.surface);
    if (changed('rain','rain2')) rain.setModes(next.rain, next.rain2);
    if (changed('rain','rain2','material','second','materialPalette','secondPalette'))
      weather.setLayers(next.material,next.second,next.rain,next.rain2,next.materialPalette,next.secondPalette);
    if (changed('header','headerPalette')) weather.setDecoration(next.header,next.headerPalette);
    if (changed('finish','finishPalette')) finishes.setMode(next.finish,next.finishPalette);
    if (changed('look')) {
      sceneChange++;
      atmosphereEnabled = next.look !== 'none';
      if (atmosphereEnabled) positionAtmosphere();
      heat?.destroy();
      heat = next.look === 'heat' ? createHeroHeat(() => stage, visible => sky.setLook(visible ? 'none' : 'heat')) : undefined;
      sky.setLook(heat?.active ? 'none' : next.look);
      if (!atmosphereEnabled && stage) void finishAtmosphereExit(sceneChange);
    }
    if (changed('look','intensity')) heat?.configure(next.intensity/100, motion.matches || next.paused);
    if (changed('rain','rain2','material','second','surface','header','finish','intensity','precipitation','accumulate')) refreshTargets(changed('header'));
  }
  window.addEventListener('resize',() => { weather.resize(); rain.resize(); },{passive:true,signal});
  update(initial);
  motion.addEventListener('change',updateMotion,{signal});
  document.addEventListener('visibilitychange', () => {
    setWindPaused(motion.matches || mix.paused || document.hidden);
    weather.visibilityChanged(); rain.visibilityChanged();
  }, {signal});
  window.addEventListener('coast:reset-seasonal-buildup',() => { brush.clear(); weather.clear(); rain.clear(); },{signal});
  return {
    update,
    destroy() {
      controller.abort(); modalObserver.disconnect(); targets?.destroy(); brush.clear();
      weather.destroy(); rain.destroy(); sky.destroy(); finishes.destroy(); heat?.destroy();
      sceneChange++;
      foreground.remove(); detachAtmosphere();
      setWindPaused(true);
    },
  };
}
