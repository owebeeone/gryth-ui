import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

// Gearu runs this from its temporary candidate, not the GWZ checkout.
// Clone source dependencies into a disposable workspace; external Glade and
// Wyred source checkouts are read-only and must match the reviewed revisions.
const workspace = process.env.GRYTH_RELEASE_WORKSPACE;
if (!workspace) { throw new Error('Set GRYTH_RELEASE_WORKSPACE to the GWZ workspace root.'); }
const root = resolve(workspace);
const neighbours = dirname(root);
const dependencies = [
  ['grip-core', 'b9d7149a1c3748ad2b4490d9d70ca23ee121268f'],
  ['grip-react', '2a42485c95a40d81f527db5f246cb5c6d8b579c0'],
  ['glade-decl-ts', 'f1b7492f3a970a8af25415356c3fb62db40c4a15'],
  ['glial', '6a9a9e216629ccdd6b57aa0c66436d5fa7e0e654'],
  ['taut-shape-ts', 'b729933da5561ddc152cdcc92b4c10e0aa701976'],
];
const external = [
  ['glade-wz/glade-chat', '9238d21f6a36597e0e72a2cd8aa9fab9597ad73e'],
  ['glade-wz/glade', '491dda9645a3ef76b6c1632fbb6bddef926e40a7'],
  ['wyred-wz/wyred-ui', '7d1d80729d5d542d42fd592115124b0834c47647'],
];
const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const output = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
for (const [path, sha] of external) {
  const source = join(neighbours, path);
  if (!existsSync(source) || output(['rev-parse', 'HEAD'], source) !== sha || output(['status', '--porcelain', '--untracked-files=no'], source)) {
    throw new Error(`Reference checkout ${source} must be clean at ${sha}.`);
  }
}
const scratch = mkdtempSync(join(tmpdir(), 'gryth-release-'));
try {
  const target = join(scratch, 'workspace');
  const app = join(target, 'gryth-ui');
  cpSync(process.cwd(), app, { recursive: true, filter: path => !['.git', 'node_modules', 'dist', 'dist-gyld'].includes(basename(path)) });
  for (const [name, sha] of dependencies) {
    run('git', ['clone', '--quiet', '--no-hardlinks', join(root, name), join(target, name)], scratch);
    run('git', ['checkout', '--quiet', '--detach', sha], join(target, name));
  }
  for (const name of ['glade-wz', 'wyred-wz']) {
    symlinkSync(join(neighbours, name), join(scratch, name), 'dir');
  }
  const taut = join(target, 'taut-shape-ts');
  run('pnpm', ['install', '--ignore-workspace', '--frozen-lockfile', '--ignore-scripts'], taut);
  run('pnpm', ['build'], taut);
  run('pnpm', ['install', '--frozen-lockfile', '--ignore-scripts'], app);
  run('pnpm', ['--filter', '@owebeeone/grip-core', 'build'], app);
  run('pnpm', ['--filter', '@owebeeone/grip-react', 'build'], app);
  for (const command of ['test', 'lint', 'build', 'build:gyld', 'test:py']) {
    run('pnpm', [command], app);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
