// Paints every card, in a browser, and keeps it as a picture: tall for the card, wide for the page, and how deep everything stands.
//   node coast-next/collecting/paint/paint.cjs [names]   (needs Playwright and Pillow)
const { chromium } = require('playwright');
const { readFileSync, writeFileSync, mkdirSync, rmSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const names = ['lamp', 'low-water', 'fog-signal', 'drowned-bell', 'keepers-stairs', 'black-rock', 'wreckers', 'lights-out', 'great-lens', 'arrival', 'dark-side', 'greenhouse', 'ring-road', 'red-shift', 'kestrel', 'first-dune', 'the-well', 'glass-storm', 'canyon', 'two-suns', 'amber'];
/** The rare ones have two pictures. */
const two = new Set(['lamp', 'lights-out', 'great-lens', 'arrival', 'red-shift', 'kestrel', 'first-dune', 'two-suns', 'amber']);
const only = process.argv.slice(2), out = join(__dirname, '../art'), raw = join(tmpdir(), `painted-${process.pid}`);
(async () => {
  mkdirSync(raw, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
  page.on('console', (line) => console.log(line.text()));
  await page.setContent('<canvas></canvas>');
  await page.evaluate((source) => {
    const canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });
    const make = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram();
    gl.attachShader(program, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}'));
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, source));
    gl.linkProgram(program); gl.useProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) console.log(gl.getProgramInfoLog(program));
    window.paint = (s, v, w, h, depth) => {
      canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST);
      const set = (name) => gl.getUniformLocation(program, name);
      gl.uniform2f(set('R'), w, h); gl.uniform1f(set('V'), v); gl.uniform1f(set('PX'), .7 / h); gl.uniform1i(set('S'), s); gl.uniform1i(set('DEPTH'), depth ? 1 : 0);
      for (let y = 0; y < h; y += 64) { gl.scissor(0, y, w, 64); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); }
      return canvas.toDataURL('image/png');
    };
  }, readFileSync(join(__dirname, 'scenes.glsl'), 'utf8'));
  for (const [s, name] of names.entries()) {
    if (only.length && !only.includes(name)) continue;
    const jobs = [[name, 0, 720, 1008, false], [`${name}-wide`, 0, 1600, 900, false], [`${name}-deep`, 0, 360, 504, true]];
    if (two.has(name)) jobs.push([`${name}-other`, 1, 720, 1008, false]);
    for (const [file, v, w, h, depth] of jobs) {
      const url = await page.evaluate(([s, v, w, h, d]) => window.paint(s, v, w, h, d), [s, v, w, h, depth]);
      writeFileSync(join(raw, `${file}.png`), Buffer.from(url.split(',')[1], 'base64'));
      execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],"WEBP",quality=int(sys.argv[3]),method=6)', join(raw, `${file}.png`), join(out, `${file}.webp`), depth ? '70' : '84']);
    }
    console.log(name);
  }
  await browser.close(); rmSync(raw, { recursive: true });
})();
