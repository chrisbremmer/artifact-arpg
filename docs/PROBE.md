# What works inside an artifact frame (measured 2026-12-23, Claude desktop app, Chrome 156, M1 Pro)

| Feature | Result |
|---|---|
| WebGL2 | Works on the GPU (ANGLE Metal). Float and half-float targets, float filtering, timer queries, parallel shader compile, 4x MSAA |
| WebGPU | Works, with timestamp queries |
| WebAssembly | Works inline, streaming and from a file |
| Own files by relative path | `.js`, `.json`, `.wasm`, `.glb`, `.bin` all load. **`.glb` and `.bin` are not served to visitors on a public link**, so bake data into `.js` |
| Dynamic `import()`, CDN import | Works |
| Workers | Classic, module and blob all work, with OffscreenCanvas and WebGPU inside |
| SharedArrayBuffer | Not available (not cross-origin isolated) |
| Gamepad API | Allowed by the frame's policy and callable; not tried with a real controller |
| localStorage, IndexedDB, `claude.use("db")`, `claude.hot` | Work |
| Fullscreen | Enabled by policy, needs a click |
| Not measured by the probe | Audio playback, pointer lock and entering fullscreen (they need a real click) |

Choice: three.js on WebGL2 (widest support, mature), a custom deterministic combat simulation, Rapier (WASM) for debris and bodies.
