/**
 * Copies the two external data inputs into the places the app expects:
 *
 *  1. the curated historical seed (project-docs) -> src/data/atlas.seed.json
 *  2. world-atlas country topology (node_modules) -> public/data/countries-50m.json
 *
 * Keeping this as an explicit step means the repository never has to vendor a
 * 750 kB topology by hand, and the seed stays a copy of the authored source
 * rather than something the app edits in place.
 */
import { copyFile, mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const jobs = [
  {
    from: resolve(root, 'project-docs/data/atlas_seed.json'),
    to: resolve(root, 'src/data/atlas.seed.json'),
    label: 'historical seed',
  },
  {
    from: resolve(root, 'node_modules/world-atlas/countries-50m.json'),
    to: resolve(root, 'public/data/countries-50m.json'),
    label: 'country topology',
  },
];

let failed = false;

for (const job of jobs) {
  try {
    await stat(job.from);
  } catch {
    console.error(`[prepare-data] missing source for ${job.label}: ${job.from}`);
    failed = true;
    continue;
  }
  await mkdir(dirname(job.to), { recursive: true });
  await copyFile(job.from, job.to);
  const { size } = await stat(job.to);
  console.log(`[prepare-data] ${job.label} -> ${job.to} (${Math.round(size / 1024)} kB)`);
}

if (failed) {
  console.error('[prepare-data] one or more sources were unavailable. Run `npm install` first.');
  process.exit(1);
}
