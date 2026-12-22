/**
 * This function starts `run` with a `globalThis.process` that has an empty
 * `env`. Babel 8.1 reads `process.env.BABEL_SHOW_CONFIG_FOR` for each file,
 * also in the browser, where `process` does not exist. The function removes the
 * object after the call, so that no library takes the page for Node.js. In
 * Node.js, `process` exists and does not change.
 */
export function withProcessEnv<T>(run : () => T) : T {
    if ("process" in globalThis) return run();
    Object.defineProperty(globalThis, "process", { value : { env : {} }, configurable : true });
    try {
        return run();
    } finally {
        Reflect.deleteProperty(globalThis, "process");
    }
}
