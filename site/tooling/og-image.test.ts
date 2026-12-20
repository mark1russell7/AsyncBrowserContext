import type { SiteFacts } from "@mark1russell7/site-pages";
import { describe, expect, it } from "vitest";
import { ogCard, ogImageAlt, ogImageHtml } from "./og-image";

const SITE : SiteFacts = {
    url : "https://owner.github.io/Repo/",
    name : "async-browser-context",
    softwareDescription : "The library.",
    repository : "https://github.com/owner/Repo",
    license : "MIT",
};

describe("Open Graph images", () => {
    it("gives a content page its sections, its title and its description", () => {
        expect(ogCard({ path : "docs/concepts/rules", title : "Context rules – abc", heading : "Context rules", description : "The rules." }, SITE, "Fallback."))
            .toEqual({ eyebrow : "Docs / Concepts", title : "Context rules", description : "The rules.", siteName : "async-browser-context", address : "owner.github.io/Repo" });
        expect(ogCard({ path : "docs", title : "Overview – abc", heading : "Overview" }, SITE, "Fallback."))
            .toMatchObject({ eyebrow : "Docs", description : "Fallback." });
    });

    it("gives the home page the kind of project and its license", () => {
        expect(ogCard({ path : "", title : "abc: x", heading : "x" }, SITE, "Fallback.").eyebrow).toBe("TypeScript library · MIT license");
    });

    it("tells the tree of context frames in the text alternative", () => {
        expect(ogImageAlt({ path : "", title : "abc: x", heading : "AsyncLocalStorage for browsers" }, SITE))
            .toBe("async-browser-context: AsyncLocalStorage for browsers. A tree of context frames on graph paper.");
        expect(ogImageAlt({ path : "docs/concepts/rules", title : "Context rules – abc", heading : "Context rules" }, SITE))
            .toBe("Context rules, a page of the async-browser-context site. A tree of context frames on graph paper.");
    });

    it("escapes the text and uses the fonts of the site", () => {
        const html = ogImageHtml(
            { eyebrow : "Docs", title : "<b>Bold</b> & co", description : "1 < 2", siteName : "abc", address : "a.b/c" },
            { sans : ["url(sans.woff2)"], mono : ["url(mono.woff2)"] },
        );
        expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt; &amp; co");
        expect(html).toContain("1 &lt; 2");
        expect(html).toContain(`@font-face{font-family:"Atkinson Hyperlegible Next";src:url(sans.woff2)`);
        expect(html).toContain(`@font-face{font-family:"Atkinson Hyperlegible Mono";src:url(mono.woff2)`);
        expect(html).toContain("width: 1200px; height: 630px;");
        expect(html).toContain("data-ready");
    });
});
