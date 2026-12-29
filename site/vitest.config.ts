import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import { BROWSER_API } from "@mark1russell7/site-pages/vite";
import { lostFilesCheck } from "../test/vitest/lost-files.ts";
import viteConfig, { BABEL_BROWSER_ALIASES } from "./vite.config.ts";

export default mergeConfig(viteConfig, defineConfig({
    // A run fails when a planned test file has no finished result (../test/vitest/lost-files.ts)
    plugins : [lostFilesCheck()],
    test : {
        projects : [
            {
                extends : true,
                test : {
                    name : "site (node)",
                    environment : "node",
                    include : ["tooling/**/*.test.ts", "src/**/*.test.{ts,tsx}"],
                    exclude : ["**/node_modules/**", "**/*.browser.test.{ts,tsx}"],
                },
            },
            {
                extends : true,
                test : {
                    name : "site (browser)",
                    include : ["src/**/*.browser.test.{ts,tsx}"],
                    // The playground compiles code with @babel/core in the browser (refer to vite.config.ts).
                    alias : BABEL_BROWSER_ALIASES,
                    testTimeout : 60_000,
                    // The browser API server takes the first free port on 127.0.0.1, as in the tests of the library
                    // (refer to `BROWSER_API` of `@mark1russell7/site-pages/vite`). The default port of Vitest can be in a port range that
                    // Windows reserves, or another program can use it at the other address family.
                    api : BROWSER_API,
                    browser : {
                        enabled : true,
                        headless : true,
                        provider : playwright(),
                        screenshotFailures : false,
                        instances : [{ browser : "chromium" }],
                    },
                },
            },
        ],
    },
}));
