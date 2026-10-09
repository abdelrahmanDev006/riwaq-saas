#!/usr/bin/env node
// Use the installed CLI whose exact version matches this release lockfile.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
try {
  const installedPath = require.resolve('prisma/package.json', { paths: [path.join(root, 'packages/database')] });
  const installed = JSON.parse(fs.readFileSync(installedPath));
  const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json')));
  const key = path.relative(root, path.dirname(installedPath)).split(path.sep).join('/');
  const expected = lock.packages?.[key]?.version;
  if (!expected || installed.version !== expected) throw new Error(`installed ${installed.version}, locked ${expected || 'missing'}`);
  const result = spawnSync(process.execPath, [path.resolve(path.dirname(installedPath), installed.bin.prisma), 'migrate', 'status', '--schema', path.join(root, 'packages/database/prisma/schema.prisma')], { stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
} catch (error) {
  console.error(`Exact release Prisma unavailable: ${error.message}. Run npm ci and generate:database for this release; no CLI will be downloaded.`);
  process.exit(1);
}
