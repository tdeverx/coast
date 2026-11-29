import { expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { retainBrowserAssets } from '../scripts/browser-asset-retention.js';

const day = 24 * 60 * 60 * 1000;
const appPath = '/_app/immutable/';
const request = (path: string, method = 'GET') => new Request(`https://example.invalid${path}`, { method });

async function archiveFixture() {
  const root = await mkdtemp(join(tmpdir(), 'coast-browser-assets-'));
  const data = join(root, 'data');
  let clock = Date.now();
  async function start(version: string) {
    const build = join(root, version);
    const asset = join(build, 'client', '_app', 'immutable', 'chunks', `${version}.js`);
    await mkdir(dirname(asset), { recursive: true });
    await writeFile(asset, `export default '${version}';`);
    await writeFile(join(build, 'client', '_app', 'version.json'), JSON.stringify({ version }));
    return retainBrowserAssets(build, data, '_app', '/', () => clock);
  }
  return {
    start,
    advance: (days: number) => { clock += days * day; },
    archive: join(data, 'runtime', 'browser-assets'),
    deleteBuild: (version: string) => rm(join(root, version), { recursive: true }),
    cleanup: () => rm(root, { recursive: true, force: true }),
  };
}

test('an open tab can fetch immutable chunks for seven days from the day its build was replaced', async () => {
  const fixture = await archiveFixture();
  try {
    const first = await fixture.start('first');
    const path = `${appPath}chunks/first.js`;
    expect(await first(request(path))).toBeUndefined();
    await fixture.deleteBuild('first');
    fixture.advance(30);
    const second = await fixture.start('second');
    const response = await second(request(path));
    expect(await response?.text()).toBe("export default 'first';");
    expect(response?.headers.get('content-type')).toContain('javascript');
    expect(response?.headers.get('cache-control')).toContain('immutable');
    const head = await second(request(path, 'HEAD'));
    expect(head?.headers.get('content-length')).toEqual(response?.headers.get('content-length'));
    expect(await head?.text()).toBe('');
    expect(await second(request(path, 'POST'))).toBeUndefined();
    expect(await second(request('/_app/version.json'))).toBeUndefined();
    expect(await second(request('/_app/immutable/chunks/%2e%2e%2fversion.json'))).toBeUndefined();

    fixture.advance(6);
    expect(await second(request(path))).toBeDefined();
    const restarted = await fixture.start('second');
    fixture.advance(2);
    expect(await restarted(request(path))).toBeUndefined();
    await fixture.start('second');
    expect((await readdir(fixture.archive)).sort()).toEqual([expect.stringMatching(/^[a-f0-9]{64}$/), 'active']);
  } finally {
    await fixture.cleanup();
  }
});

test('retention prunes builds beyond the two most recently replaced releases', async () => {
  const fixture = await archiveFixture();
  try {
    await fixture.start('one');
    for (const build of ['two', 'three', 'four']) {
      fixture.advance(1);
      await fixture.start(build);
    }
    const latest = await fixture.start('four');
    expect(await latest(request(`${appPath}chunks/one.js`))).toBeUndefined();
    expect(await latest(request(`${appPath}chunks/two.js`))).toBeDefined();
    expect(await latest(request(`${appPath}chunks/three.js`))).toBeDefined();
    expect(await latest(request(`${appPath}chunks/four.js`))).toBeUndefined();
    expect((await readdir(fixture.archive)).filter(name => name !== 'active')).toHaveLength(3);
  } finally {
    await fixture.cleanup();
  }
});
