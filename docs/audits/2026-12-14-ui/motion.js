// Svelte needs an easing function. Sample the same CSS easing as the controls
// with an unplayed effect, without attaching any animation to the page.
const curves = new Map();
// Vite can serialize 240ms as .24s. Web Animations and Svelte use milliseconds.
function milliseconds(value) {
  return Math.round(parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000));
}
export function motion(token = '--motion') {
  if (document.body.hasAttribute('data-reduce') || matchMedia('(prefers-reduced-motion: reduce)').matches) return {duration:0};
  const style = getComputedStyle(document.body);
  const duration = milliseconds(style.getPropertyValue(token));
  const easing = style.getPropertyValue('--ease').trim();
  if (!curves.has(easing)) {
    const effect = new KeyframeEffect(null, [], {duration:1, easing, fill:'both'});
    const animation = new Animation(effect);
    curves.set(easing, t => {
      animation.currentTime = t;
      return effect.getComputedTiming().progress;
    });
  }
  return {duration, easing:curves.get(easing)};
}

// CSS shortens a transition when it reverses before finishing. Keep the
// browser's interpolated start value, but give each spring its full duration.
// One listener also covers keyboard focus, nested actions and artwork masks.
export function keepSpringTiming() {
  const properties = new Set(['transform','scale','--surface-zoom','--card-glass-scale','--live-menu-scale']);
  let spring, easing;
  document.addEventListener('transitionrun', event=>{
    const {target,propertyName,pseudoElement}=event;
    if(!properties.has(propertyName))return;
    const transition=target.getAnimations({subtree:Boolean(pseudoElement)}).find(a=>
      a.transitionProperty===propertyName && a.effect.target===target &&
      (a.effect.pseudoElement??'')===pseudoElement);
    if(!transition)return;
    const timing=transition.effect.getTiming();
    const style=getComputedStyle(target,pseudoElement||null);
    const duration=milliseconds(style.getPropertyValue('--card-hover-duration'));
    if(!(duration>timing.duration))return;
    // Compare the browser's serialized easing so unrelated transforms stay untouched.
    const curve=style.getPropertyValue('--action-spring').trim();
    if(!curve)return;
    if(curve!==spring){
      easing=new KeyframeEffect(null,[],{easing:curve}).getTiming().easing;
      spring=curve;
    }
    if(timing.easing===easing)transition.effect.updateTiming({duration});
  });
}
