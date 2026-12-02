import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const assets = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && path.join(entry.parentPath, entry.name) !== path.join(dist, 'sw.js'))
  .map((entry) => path.relative(dist, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
  .sort();

if (!assets.includes('index.html')) throw new Error('La build no contiene index.html.');

const template = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
const fingerprint = createHash('sha256').update(template);
for (const asset of assets) {
  const hash = createHash('sha256').update(await readFile(path.join(dist, asset))).digest('hex');
  fingerprint.update(JSON.stringify([asset, hash]));
}
const version = fingerprint.digest('hex').slice(0, 16);
await writeFile(path.join(dist, 'sw.js'), template
  .replace('"BUILD_VERSION"', JSON.stringify(version))
  .replace('"BUILD_ASSETS"', JSON.stringify(assets)));
console.log(`DinoMate · ${assets.length} archivos preparados para uso sin conexión`);
