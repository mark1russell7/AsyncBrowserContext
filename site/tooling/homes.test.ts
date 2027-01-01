import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { BROWSER_API } from "@mark1russell7/site-pages/vite";
import { describe, expect, it } from "vitest";
import { BROWSER_API as LIBRARY_BROWSER_API, VITEST_PORTS } from "../../test/vitest/free-port.ts";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");

function sourceFiles(folder : string) : string[] {
    return readdirSync(folder, { withFileTypes : true }).flatMap(entry => {
        const path = join(folder, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
    });
}

/** The functions of `@mark1russell7/site-pages` and its entries `/mdx`, `/vite` and `/react`. A copy in this package is a defect: the fix is a change of the home. */
const HOME_FUNCTIONS = [
    "extractFrontmatter", "isFrontmatterRequest", "mdxFrontmatterPlugin", "collectToc", "expressionText", "rehypeExportToc",
    "parseFenceMeta", "remarkMermaid", "replaceMermaidFences", "readPageTrees", "pageText", "searchText", "CODE_THEMES", "SEARCH_INDEX_ID",
    "folderRedirects", "redirectHtml", "readContentFiles", "contentSearchIndex", "mdxPlugins", "codeTokenLines", "BROWSER_API",
    "mountApp", "routePathOf", "whenReady", "findCounterpart", "getHandoffState", "subscribeHandoff", "PRERENDERED_ATTRIBUTE", "ErrorBoundary", "memoizePromise",
];

// The tests of the library have their own address of the browser API server, because the root package has no dependency on the home.
describe("the address of the browser API server", () => {
    it("is the same for the site and for the library, and it is not in the range of Vitest", () => {
        expect(BROWSER_API).toEqual(LIBRARY_BROWSER_API);
        expect(BROWSER_API.port).toBeLessThan(VITEST_PORTS.first);
    });
});

describe("the build tools of the pages", () => {
    const files = [...sourceFiles(join(SITE, "tooling")), ...sourceFiles(join(SITE, "src"))];

    it("finds the source files", () => {
        expect(files.length).toBeGreaterThan(20);
    });

    it.each(HOME_FUNCTIONS)("%s is not defined in this package: it comes from the home", name => {
        const definition = new RegExp(`\\b(?:function|const|let|class)\\s+${name}\\b`);
        expect(files.filter(file => definition.test(readFileSync(file, "utf8"))).map(file => relative(SITE, file))).toEqual([]);
    });
});
