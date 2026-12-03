---
"async-browser-context": minor
---

The library does not write to the console. An error of a hook goes to `reportError()`, or to `process.emitWarning()` when the host has no `reportError()`, as in Node.js. The notice about the patches of an older copy is an error to the host by the same path, one time. The notice and the Node.js fallback go to a new place, and a caller can see this change. Thus before 1.0.0 it is a minor change.
