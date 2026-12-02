import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';

const generator = fileURLToPath(new URL('../tools/precache.mjs', import.meta.url));
const scope = 'https://example.invalid/DinoMate/';

test('the build precaches scoped assets and serves an offline navigation', async (context) => {
  const dist = await mkdtemp(path.join(import.meta.dirname, 'precache-'));
  context.after(() => {
    assert.equal(path.dirname(dist), import.meta.dirname);
    return rm(dist, { recursive: true, force: true });
  });
  await mkdir(path.join(dist, 'assets'));
  await writeFile(path.join(dist, 'index.html'), '<main>DinoMate</main>');
  await writeFile(path.join(dist, 'assets', 'entry-AB123.js'), 'console.info("fixture");');
  await writeFile(path.join(dist, 'manifest.webmanifest'), '{}');
  const run = () => spawnSync(process.execPath, [generator, dist], { encoding: 'utf8' });
  const result = run();
  assert.equal(result.status, 0, result.stderr);

  const workerFile = path.join(dist, 'sw.js');
  const worker = await readFile(workerFile, 'utf8');
  const events = new Map();
  const installed = new Map();
  const contents = new Map([
    [`${scope}index.html`, '<main>DinoMate</main>'],
    [`${scope}assets/entry-AB123.js`, 'console.info("fixture");'],
    [`${scope}manifest.webmanifest`, '{}'],
  ]);
  runInNewContext(worker, {
    URL, Request, Response,
    self: { registration: { scope }, addEventListener: (event, listener) => events.set(event, listener) },
    caches: { open: async () => ({
      addAll: async (requests) => {
        for (const { url } of requests) {
          assert.ok(contents.has(url), `unexpected install request ${url}`);
          installed.set(url, contents.get(url));
        }
      },
      match: async (key) => installed.get(typeof key === 'string' ? key : key.url),
    }) },
    fetch: async () => { throw new Error('offline'); },
  });
  let installation;
  events.get('install')({ waitUntil: (promise) => { installation = promise; } });
  await installation;
  assert.deepEqual([...installed.keys()].sort(), [...contents.keys()].sort());

  function probeReadiness() {
    let response;
    events.get('fetch')({
      request: { url: `${scope}__pwa_ready__`, mode: 'cors', method: 'GET' },
      respondWith: (promise) => { response = promise; },
    });
    return response;
  }

  assert.equal((await probeReadiness())?.headers.get('X-DinoMate-Precache'), 'ready');

  for (const [url, mode, expected] of [
    [`${scope}?from=homescreen`, 'navigate', '<main>DinoMate</main>'],
    [`${scope}assets/entry-AB123.js`, 'cors', 'console.info("fixture");'],
  ]) {
    let response;
    events.get('fetch')({ request: { url, mode, method: 'GET' }, respondWith: (promise) => { response = promise; } });
    assert.equal(await response, expected);
  }
  for (const request of [
    { url: 'https://example.invalid/another/index.html', mode: 'navigate', method: 'GET' },
    { url: `${scope}index.html`, mode: 'cors', method: 'POST' },
  ]) {
    events.get('fetch')({ request, respondWith: () => assert.fail(`intercepted ${request.method} ${request.url}`) });
  }

  installed.delete(`${scope}manifest.webmanifest`);
  assert.equal((await probeReadiness())?.headers.get('X-DinoMate-Precache'), 'incomplete');

  assert.equal(run().status, 0);
  assert.equal(await readFile(workerFile, 'utf8'), worker, 'identical builds keep the cache version');
  await writeFile(path.join(dist, 'index.html'), '<main>DinoMate nuevo</main>');
  assert.equal(run().status, 0);
  assert.notEqual(await readFile(workerFile, 'utf8'), worker, 'updated HTML invalidates the cache');
});
