// Weather, loose material and the sky sample one clock. Hidden time never advances a gust.
let elapsed = 0;
let started = performance.now();
export function setWindPaused(paused) {
  if (paused && started !== null) {
    elapsed += (performance.now() - started) / 1000;
    started = null;
  } else if (!paused && started === null) {
    started = performance.now();
  }
}
const speeds = {auto: 77, still: 0, light: 24, breeze: 77, brisk: 130, strong: 204, gale: 284};
export function isNaturalWind(config) {
  return config.direction === 'auto' && config.strength === 'auto' && config.gusts === 'steady';
}
export function windSpeed(config) {
  const speed = speeds[config.strength] ?? 0;
  if (!speed || isNaturalWind(config)) return 0;
  const seconds = elapsed + (started === null ? 0 : (performance.now() - started) / 1000);
  let heading = 1;
  if (config.direction === 'left') heading = -1;
  if (config.direction === 'variable') heading = Math.sin(seconds * .18 + 1.2 * Math.sin(seconds * .053) + .7);
  if (config.direction === 'auto') heading = .75 + .16 * Math.sin(seconds * .13);
  let gust = 1;
  if (config.gusts !== 'steady') {
    const phase = seconds * (config.gusts === 'frequent' ? .99 : .35);
    const swell = .5 + .5 * Math.sin(phase - .8 + .72 * Math.sin(phase * .37));
    gust = .70 + .85 * swell ** 3;
  }
  return heading * speed * gust;
}
