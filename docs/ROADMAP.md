# Roadmap

This file is the plan of async-browser-context. The [Status page](https://mark1russell7.github.io/AsyncBrowserContext/status/) of the site reads it.

The [change history](../CHANGELOG.md) gives the details of each version.

| ID | Item | Status | Summary |
| --- | --- | --- | --- |
| ABC-1 | The new design | done | Version 0.1.0: the TC39 `AsyncContext` API, the Babel preset, the Vite plugin and the Node.js entry. |
| ABC-2 | Callback hooks | done | Version 0.2.0: a tool can find the operation and the function of a long task in each browser. |
| ABC-3 | More build tools | done | Version 0.2.1: setups for webpack, Rspack, Rollup, esbuild, Next.js and SWC, with a test in CI. |
| ABC-4 | Faster async functions | done | Versions 0.2.2 and 0.2.3: async functions and async generators continue with a native `await`. |
| ABC-5 | The rules of the drafts | done | Version 0.3.0: the context rules follow the TC39 draft, and the event patch follows the DOM. |
| ABC-6 | Server code of Next.js | done | Version 0.3.2: the preset does not change React Server Components code, so Next.js builds it. |
| ABC-7 | No console output | done | Version 0.4.0: an error of a hook goes to the host, not to the console. |
| ABC-8 | Repository checks | done | A trust policy, a shared TypeScript preset for the site, an API report and this roadmap. |
| ABC-9 | A code link in an open tab | open | The playground reads the code of a link only at the first load. A second link must also change the code. |
