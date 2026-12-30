// Times the hub in a real browser on this computer.
//   bun coast-next/speed/run.ts <folder> [<folder> ...] [--browser "/path/to/browser"] [--scale 2] [--size 1440,1000] [--only weather] [--profile "activity opens"]
// `--browser webkit` is Safari's engine, the one Playwright brings, without a window.
// `--profile` writes where the time of one step goes next to the build, as `<step>.cpuprofile`. Only in Chrome's engine. Build with SPEED_NAMES=1 to read it.
// Each folder is a build from coast-next/speed/vite.config.mjs. Keep the window that opens in view.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';

const args = process.argv.slice(2);
const option = (name: string, or: string) => { const at = args.indexOf(name); return at < 0 ? or : args.splice(at, 2)[1]!; };
const browser = option('--browser', process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium');
const scale = option('--scale', '2');
const size = option('--size', '1440,1000');
/** Which of the tests, like `weather`, for a build made with SPEED_PAGE=weather. `opens` and `activity` need no build of their own. */
const only = option('--only', '');
const profiled = option('--profile', '');
const extra = option('--flags', '').split(' ').filter(Boolean);

let failed = false;

async function byPlaywright(address: string, folder: string) {
  const { chromium, webkit } = await import('playwright');
  const [width, height] = size.split(',').map(Number) as [number, number];
  const engine = browser === 'webkit' ? await webkit.launch() : await chromium.launch({ executablePath: browser, args: extra });
  const page = await (await engine.newContext({ viewport: { width, height }, deviceScaleFactor: Number(scale) })).newPage();
  if (profiled) {
    const inside = await page.context().newCDPSession(page);
    await inside.send('Profiler.enable');
    await inside.send('Profiler.setSamplingInterval', { interval: 200 });
    await page.exposeFunction('watched', async (name: string, on: boolean) => {
      if (name !== profiled) return;
      if (on) return void (await inside.send('Profiler.start'));
      await Bun.write(join(folder, `${name}.cpuprofile`), JSON.stringify((await inside.send('Profiler.stop')).profile));
    });
  }
  await page.goto(address);
  return engine;
}

for (const folder of args) {
  let finish!: (result: any) => void;
  const finished = new Promise<any>((done) => { finish = done; });
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === '/result') { finish(await request.json()); return new Response(); }
    return new Response(Bun.file(join(folder, normalize(pathname === '/' ? '/index.html' : pathname))));
  } });
  const profile = await mkdtemp(join(tmpdir(), 'coastal-speed-'));
  const address = `http://127.0.0.1:${server.port}/?speed${only && `=${only}`}`;
  const open = browser === 'webkit' || profiled ? await byPlaywright(address, folder) : undefined;
  const window = open ? undefined : Bun.spawn([browser, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', `--window-size=${size}`, '--window-position=0,0', `--force-device-scale-factor=${scale}`,
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', ...extra, `--app=${address}`], { stdout: 'ignore', stderr: 'ignore' });
  const result = await Promise.race([finished, Bun.sleep(240_000).then(() => { throw new Error('the browser did not report back in four minutes'); })]).finally(async () => {
    await open?.close(); window?.kill('SIGKILL'); await window?.exited; server.stop(true); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  });
  console.log(`\n${folder}\n${result.card}, ${result.size.join(' x ')}`);
  for (const run of result.runs) { console.log(run.waitsForCard ? 'waiting for the graphics card' : 'as it feels'); console.table(run.phases); if (run.sizes) console.table(run.sizes); }
  // However long the history, only what is on and near the screen exists.
  for (const { sizes } of result.runs) if (sizes && sizes.open.glass - sizes.before.glass > 40) {
    console.error(`Activity added ${sizes.open.glass - sizes.before.glass} pieces of glass`);
    failed = true;
  }
  // A list that scrolls draws the glass. Nothing drawn means the test did not scroll it.
  for (const phase of result.runs.flatMap((run: any) => run.phases)) if (/^activity scrolls/.test(phase.name) && !phase.glassFrames) {
    console.error(`"${phase.name}" did not scroll`);
    failed = true;
  }
  // The glass has nothing new to show between two frames of the screen, so drawing far more often means it is answering itself.
  for (const phase of result.runs.flatMap((run: any) => run.phases)) if (phase.glassFrames > 2 * phase.frames + 20) {
    console.error(`"${phase.name}" drew the glass ${phase.glassFrames} times in ${phase.frames} frames`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
