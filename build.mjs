import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import * as esbuild from 'esbuild';

const root = import.meta.dirname;
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

copyDir(publicDir, distDir);

await esbuild.build({
  entryPoints: [
    path.join(root, 'src/content.ts'),
    path.join(root, 'src/popup.ts'),
  ],
  outdir: distDir,
  bundle: true,
  format: 'iife',
  target: ['chrome114'],
  minify: true,
  sourcemap: false,
  define: {
    'process.env.NODE_ENV': '"production"',
  },
});

console.log('Chrome extension built successfully into dist/');

const manifest = JSON.parse(
  fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8')
);
const zipName = `youtube-expression-extension-v${manifest.version}.zip`;
const zipOut = path.resolve(root, '..', zipName);

execSync(
  `rm -f "${zipOut}" && cd "${distDir}" && zip -r -q "${zipOut}" .`,
  { stdio: 'inherit' }
);
console.log(`Packaged archive: ${zipOut}`);
