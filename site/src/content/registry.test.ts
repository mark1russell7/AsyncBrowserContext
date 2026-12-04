import { createContentRegistry } from "@mark1russell7/site-pages/react";
import { describe, expect, it } from "vitest";
import { fallbackTitle, firstPageBelow } from "./registry";
import type { ContentEntry, ContentModule } from "./types";

const module : ContentModule = { default : () => null, toc : [] };

function entry(key : string, title : string, order : number) : ContentEntry {
    return {
        key : `../../content/${key}`,
        frontmatter : { title, description : `${title}.`, order },
        load : () => Promise.resolve(module),
    };
}

const entries : ContentEntry[] = [
    entry("docs/index.mdx", "Overview", 1),
    entry("docs/getting-started.mdx", "Getting started", 2),
    entry("docs/concepts/event-loop.mdx", "The event loop", 10),
    entry("docs/concepts/page-lifecycle.mdx", "Page lifecycle", 11),
    entry("docs/monitors/index.mdx", "All monitors", 20),
    entry("docs/monitors/drift-lag.mdx", "DriftLag", 21),
    entry("docs/architecture.mdx", "Architecture", 40),
    entry("docs/operations/grafana-stack.mdx", "Grafana stack", 50),
    entry("thesis/index.mdx", "Thesis", 1),
];

describe("fallbackTitle", () => {
    it("makes a title from the file name for a page without a valid title", () => {
        expect(fallbackTitle("concepts/event-loop")).toBe("Event loop");
        expect(fallbackTitle("monitors/index")).toBe("Monitors");
        expect(fallbackTitle("index")).toBe("Index");
    });

    // The build and the content registry of site-pages give a page with no valid title the same title.
    it("is the title that the content registry gives", () => {
        const registry = createContentRegistry([
            { key : "../../content/docs/concepts/event-loop.mdx", frontmatter : {}, load : () => Promise.resolve(module) },
            { key : "../../content/docs/monitors/index.mdx", frontmatter : { title : 3 }, load : () => Promise.resolve(module) },
        ], { sourceRoot : "content" });
        expect(registry.page("docs", "concepts/event-loop")?.meta.title).toBe(fallbackTitle("concepts/event-loop"));
        expect(registry.page("docs", "monitors")?.meta.title).toBe(fallbackTitle("monitors/index"));
    });
});

describe("firstPageBelow", () => {
    const registry = createContentRegistry(entries, { sourceRoot : "content" });

    it("gives the first page of a folder and of a section, in reading order", () => {
        expect(firstPageBelow(registry, "docs", "concepts")?.path).toBe("/docs/concepts/event-loop");
        expect(firstPageBelow(registry, "docs", "operations")?.path).toBe("/docs/operations/grafana-stack");
        expect(firstPageBelow(registry, "docs", "monitors")?.path).toBe("/docs/monitors/drift-lag");
        expect(firstPageBelow(registry, "docs", "")?.path).toBe("/docs/getting-started");
        expect(firstPageBelow(registry, "docs", "concept")).toBeUndefined();
        expect(firstPageBelow(registry, "research", "")).toBeUndefined();
    });
});
