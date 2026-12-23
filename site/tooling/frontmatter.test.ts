import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { extractFrontmatter, isFrontmatterRequest, mdxFrontmatterPlugin } from "@mark1russell7/site-pages/mdx";
import { describe, expect, it } from "vitest";

describe("isFrontmatterRequest", () => {
    it("accepts an .mdx ID with the frontmatter query", () => {
        expect(isFrontmatterRequest("/site/content/docs/index.mdx?frontmatter")).toBe(true);
        expect(isFrontmatterRequest("C:/site/content/a.mdx?frontmatter&t=123")).toBe(true);
    });

    it("rejects other IDs", () => {
        expect(isFrontmatterRequest("/site/content/docs/index.mdx")).toBe(false);
        expect(isFrontmatterRequest("/site/content/docs/index.mdx?raw")).toBe(false);
        expect(isFrontmatterRequest("/site/src/main.ts?frontmatter")).toBe(false);
    });
});

describe("mdxFrontmatterPlugin", () => {
    it("removes the query, reads and watches the file, and leaves the page itself to the compiler", async () => {
        const dir = await mkdtemp(path.join(tmpdir(), "abc-frontmatter-"));
        const file = path.join(dir, "b.mdx");
        await writeFile(file, "---\ntitle: B\n---\nText");
        const watched : string[] = [];
        const context = { addWatchFile : (watchedFile : string) : void => void watched.push(watchedFile) };
        const { load } = mdxFrontmatterPlugin();
        expect((await load.call(context, `${file}?frontmatter`))?.code).toBe("export default {\"title\":\"B\"};\n");
        expect(watched).toEqual([file]);
        expect(await load.call(context, file)).toBeNull();
        await rm(dir, { recursive : true, force : true });
    });
});

describe("extractFrontmatter", () => {
    it("reads the YAML block at the start of the file", () => {
        const source = "---\ntitle: Overview\norder: 3\nstatus: draft\n---\n\nText.\n";
        expect(extractFrontmatter(source)).toEqual({ title : "Overview", order : 3, status : "draft" });
    });

    it("reads CRLF line endings and a byte order mark", () => {
        const source = "\uFEFF---\r\ntitle: Windows\r\norder: 1\r\n---\r\nText.";
        expect(extractFrontmatter(source)).toEqual({ title : "Windows", order : 1 });
    });

    it("returns an empty object without frontmatter", () => {
        expect(extractFrontmatter("# Title\n\n---\ntitle: no\n---\n")).toEqual({});
        expect(extractFrontmatter("")).toEqual({});
    });

    it("returns an empty object if the YAML is not a mapping", () => {
        expect(extractFrontmatter("---\n- a\n- b\n---\n")).toEqual({});
    });
});
