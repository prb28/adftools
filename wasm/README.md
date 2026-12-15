# adftools for WebAssembly

`Makefile.wasm` builds every tool with [Emscripten](https://emscripten.org)
into a Node.js module (`<tool>_wasm.js`) and its `.wasm` file, which must stay
side by side with the names they were built with: `adfcopy`, `adfcreate`,
`adfdelete`, `adfdump`, `adfextract`, `adfinfo`, `adfinst` (from
`adfinstall.c`, as with Gradle), `adflist` and `adfmakedir`. They read and write
the host file system directly (NODERAWFS), so they run the same way as the
native executables on Linux, macOS and Windows, with no binary per platform.

```sh
source /path/to/emsdk/emsdk_env.sh
make -f Makefile.wasm
node wasm/test.js .
```

The CI (`.github/workflows/build.yml`) builds them this way, uploads them as the
`adftools-wasm` artifact, and attaches `adftools-wasm.zip` to the release of a tag.

## Use from JavaScript (e.g. a VS Code extension)

```js
const adfcreate = require('./adfcreate_wasm.js');

const { exitCode, stdout, stderr } = await adfcreate.run(
  ['--label=MYDISK', 'build/disk.adf'],
  { cwd: '/my/workspace' } // directory for relative paths, default process.cwd()
);
```

- Every call creates a new instance, sharing one compiled `WebAssembly.Module`
  per tool.
- `stdout` and `stderr` hold the output of the tool, and are not written to the
  process' own descriptors. As with the native executables, the progress
  messages (`Done.`) are on stderr or stdout depending on the tool, and the exit
  code is 1 even on success.
- `cwd` applies to this run only: `process.cwd()` is never changed, and
  neither is `process.exitCode`.

## Command line

```sh
node adfcreate_wasm.js --label=MYDISK disk.adf
```

Same arguments, output and exit code as the native executable.
