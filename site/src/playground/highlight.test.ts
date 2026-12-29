import { CODE_THEMES, codeTokenLines } from "@mark1russell7/site-pages/mdx";
import { describe, expect, it } from "vitest";
import { loadHighlighter, tokenize } from "./highlight";

const CODE = "// a note\nconst total = 1;\n\nexport function add(a, b) { return `${a} ${b}`; }";

// The code editor cannot import `codeTokenLines`: the entry `/mdx` uses modules of Node.js. This test holds the two forms together.
describe("the tokens of the code editor", () => {
    it("are the tokens that the build gives", async () => {
        const shiki = await loadHighlighter();
        const tokens = tokenize(shiki, CODE);
        expect(tokens).toEqual(codeTokenLines(shiki.codeToTokensWithThemes(CODE, { lang : "javascript", themes : CODE_THEMES })));
        expect(tokens.flat().some(([, light, dark]) => light !== "" && dark !== "")).toBe(true);
    });

    it("have no colors without Shiki", () => {
        expect(tokenize(undefined, "a\n\nb")).toEqual([[["a", "", ""]], [], [["b", "", ""]]]);
    });
});
