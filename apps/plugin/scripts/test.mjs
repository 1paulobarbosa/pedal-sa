// Compiles and runs the plugin's game-independent tests with the host C++ compiler.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build', process.platform === 'win32' ? 'plugin_test.exe' : 'plugin_test');

const candidates = [process.env.CXX, 'c++', 'clang++', 'g++'].filter(Boolean);
const compiler = candidates.find((cxx) => spawnSync(cxx, ['--version'], { stdio: 'ignore' }).status === 0);
if (!compiler) {
  console.error('Nenhum compilador C++ encontrado (c++, clang++ ou g++). Instale um ou defina CXX.');
  process.exit(1);
}

mkdirSync(path.dirname(out), { recursive: true });
const build = spawnSync(
  compiler,
  [
    '-std=c++17',
    '-Wall',
    '-Wextra',
    '-Werror',
    '-I',
    path.join(root, 'src'),
    path.join(root, 'test', 'plugin_test.cpp'),
    '-o',
    out,
  ],
  { stdio: 'inherit' },
);
if (build.status !== 0) process.exit(build.status ?? 1);

const run = spawnSync(out, [], { stdio: 'inherit' });
process.exit(run.status ?? 1);
