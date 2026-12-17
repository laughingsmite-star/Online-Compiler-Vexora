import { cpSync, existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const rootDir = process.cwd();
const nativeCheckTarget = path.join(rootDir, 'node_modules', 'rollup', 'dist', 'native.js');
const wasmPkgDir = path.join(rootDir, 'node_modules', '@rollup', 'wasm-node');
const rollupDir = path.join(rootDir, 'node_modules', 'rollup');

if (process.platform === 'win32' && existsSync(wasmPkgDir)) {
  let nativeWorks = false;
  if (existsSync(nativeCheckTarget)) {
    try {
      require(nativeCheckTarget);
      nativeWorks = true;
    } catch {
      nativeWorks = false;
    }
  }
  if (!nativeWorks) {
    rmSync(rollupDir, { recursive: true, force: true });
    cpSync(wasmPkgDir, rollupDir, { recursive: true });
    console.log('[vexora] Configured @rollup/wasm-node for Windows App Control compatibility.');
  }
}
