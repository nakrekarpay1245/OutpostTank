// Bundles the file:// fallback, then zips outpost_models/.
import { build } from 'esbuild';
import { execSync } from 'node:child_process';
await build({ entryPoints: ['outpost_models/src/main.js'], bundle: true, format: 'iife', minify: true, outfile: 'outpost_models/standalone.bundle.js', logLevel: 'warning' });
execSync('rm -f outpost_models.zip && zip -qr outpost_models.zip outpost_models');
console.log(execSync('ls -la outpost_models.zip').toString());
