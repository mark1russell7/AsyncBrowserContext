import { REACT_TOKENS } from "@mark1russell7/site-pages/react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THEME_STORAGE_KEY } from "../src/app/site";

const siteDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** The names of the custom properties that the rule of `selector` sets. The token rules have no nested blocks. */
function tokensOf(css : string, selector : string) : Set<string> {
    const start = css.indexOf(`${selector} {`);
    if (start < 0) throw new Error(`tokens.css has no rule ${selector}`);
    const block = css.slice(start, css.indexOf("}", start));
    return new Set([...block.matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1]!));
}

const KIT_TOKENS = Object.keys(REACT_TOKENS);

describe("the tokens of the React kit of site-pages", () => {
    // A token with no value makes a part of the kit use its light fallback, also in the dark theme.
    it("has a value for each token in the light theme", async () => {
        const css = await readFile(path.join(siteDir, "src", "styles", "tokens.css"), "utf8");
        expect(KIT_TOKENS.length).toBeGreaterThan(0);
        expect(KIT_TOKENS.filter(name => !tokensOf(css, ":root").has(name))).toEqual([]);
    });

    // The two dark rules change the same tokens, so the theme of the button and the theme of the system look the same.
    it("changes the same tokens in the dark rule of the button and in the dark rule of the system", async () => {
        const css = await readFile(path.join(siteDir, "src", "styles", "tokens.css"), "utf8");
        const selected = tokensOf(css, ":root[data-theme=\"dark\"]");
        const system = tokensOf(css, ":root:not([data-theme=\"light\"])");
        expect(KIT_TOKENS.filter(name => selected.has(name) !== system.has(name))).toEqual([]);
        expect(KIT_TOKENS.filter(name => selected.has(name)).length).toBeGreaterThan(0);
    });
});

describe("the theme key", () => {
    // The script in the head sets the theme before the first paint. A different key shows the wrong theme first.
    it("is the key that the script in the head of index.html reads", async () => {
        const html = await readFile(path.join(siteDir, "index.html"), "utf8");
        expect(html).toContain(`localStorage.getItem("${THEME_STORAGE_KEY}")`);
    });
});
