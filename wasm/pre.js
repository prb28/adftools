// Emscripten --pre-js for the WebAssembly build of adftools (Makefile.wasm).
// Runs inside the module factory, so it can reach the runtime (FS, PATH).

Module['preRun'] = [].concat(Module['preRun'] || [], () => {
  // With NODERAWFS, the runtime treats a path as absolute only when it starts
  // with '/', and prefixes any other one with the current directory. On Windows
  // "C:\disks\disk.adf" (or "C:/disks/disk.adf") is absolute, and
  // Node.js opens it as such: teach the runtime about drive letters and UNC paths.
  if (typeof process == 'object' && process.platform === 'win32') {
    PATH.isAbs = (path) => /^([A-Za-z]:)?[\\/]/.test(path);
  }

  // Working directory of this instance only (relative paths, getcwd()),
  // without changing the one of the Node.js process.
  if (Module['cwd']) {
    var cwd = Module['cwd'];
    FS.cwd = () => cwd;
    FS.chdir = (path) => { cwd = path; };
  }

  // Hand stdout / stderr to callbacks instead of the process' descriptors 1 and 2.
  var sinks = { 1: Module['onStdout'], 2: Module['onStderr'] };
  if (sinks[1] || sinks[2]) {
    // The runtime inspects descriptors 0-2 at start-up, which a host such as the
    // VS Code extension host may not have: they are not needed when captured.
    var createStandardStreams = FS.createStandardStreams;
    FS.createStandardStreams = () => {
      try {
        createStandardStreams();
      } catch (e) {
        ['/dev/stdin', '/dev/stdout', '/dev/stderr'].forEach((path, i) => {
          if (FS.getStream(i)) return;
          var node = { id: -1 - i, mode: 0o20666, node_ops: NODERAWFS, path: path };
          FS.createStream({ nfd: i, position: 0, path: path, flags: i ? 577 /* O_TRUNC|O_CREAT|O_WRONLY */ : 0, node: node }, i);
        });
      }
    };
    var write = FS.write;
    FS.write = (stream, buffer, offset, length, position, canOwn) => {
      var sink = sinks[stream.fd];
      if (sink) {
        sink(new Uint8Array(buffer.buffer, buffer.byteOffset + offset, length).slice());
        return length;
      }
      return write(stream, buffer, offset, length, position, canOwn);
    };
  }
});
