// Smoke test of the WebAssembly build: node wasm/test.js <directory of the *_wasm.js files>
// Same sequence as the VS Code extension: create a disk, install a bootblock, make a directory, copy files.
'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const buildDir = path.resolve(process.argv[2] || '.');
const tool = (name) => require(path.join(buildDir, name + '_wasm.js'));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adftools-wasm-'));
  fs.mkdirSync(path.join(dir, 'src', 's'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 's', 'startup-sequence'), 'prog\n');
  fs.writeFileSync(path.join(dir, 'src', 'prog'), Buffer.alloc(3000, 0x4e));

  const run = async (name, args) => {
    const r = await tool(name).run(args, { cwd: dir }); // relative paths are resolved against cwd
    // the tools write "Done." on stdout or stderr, and exit with 1 even on success
    assert.match(r.stdout + r.stderr, /Done\./, `${name}: ${r.stdout}${r.stderr}`);
    return r;
  };
  await run('adfcreate', ['--label=MYDISK', 'disk.adf']);
  await run('adfinst', ['-i', 'disk.adf']);
  await run('adfmakedir', ['disk.adf', 's']);
  await run('adfcopy', ['disk.adf', path.join(dir, 'src', 's', 'startup-sequence'), 's']);
  await run('adfcopy', ['disk.adf', path.join(dir, 'src', 'prog'), '/']);

  const disk = fs.readFileSync(path.join(dir, 'disk.adf'));
  assert.strictEqual(disk.length, 901120);
  assert.strictEqual(disk.toString('latin1', 0, 3), 'DOS', 'bootblock expected');

  const list = await tool('adflist').run([path.join(dir, 'disk.adf')]);
  assert.match(list.stdout, /MYDISK/);
  assert.match(list.stdout, /\s5\s+\S+\s+\S+\s+s\/startup-sequence/);
  assert.match(list.stdout, /\s3000\s+\S+\s+\S+\s+prog/);

  // errors: no "Done.", process left untouched
  const r = await tool('adfcopy').run([path.join(dir, 'missing.adf'), path.join(dir, 'src', 'prog'), '/']);
  assert.doesNotMatch(r.stdout + r.stderr, /Done\./);
  assert.match(r.stderr, /missing\.adf/);
  assert.strictEqual(process.exitCode, undefined);

  fs.rmSync(dir, { recursive: true });
  console.log('wasm smoke test passed');
})().catch((e) => { console.error(e); process.exit(1); });
