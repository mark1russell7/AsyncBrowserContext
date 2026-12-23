import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { colorTokens, folderRedirects, headTags, PRERENDERED_ATTRIBUTE, redirectHtml, staticSitePlugin } from "@mark1russell7/site-pages";
import { PRERENDERED_ATTRIBUTE as APP_PRERENDERED_ATTRIBUTE } from "../src/lib/readiness";
import { contentRoutes, homeRoute, readingRoutes, siteFacts, siteHeadOptions, siteRoutes, STATIC_SITE, type SiteRoute } from "./static-routes";

const TEMPLATE = `<!doctype html><html><head><meta name="description" content="The site &amp; more." /><title>async-browser-context: AsyncLocalStorage for browsers</title></head><body><div id="root"></div></body></html>`;

const folders : string[] = [];

afterEach(async () => {
    await Promise.all(folders.splice(0).map(folder => rm(folder, { recursive : true, force : true })));
});

/** A content folder in the temporary folder of the system. The test removes it after each test. */
async function contentDir() : Promise<string> {
    const dir = await mkdtemp(path.join(tmpdir(), "abc-routes-"));
    folders.push(dir);
    await mkdir(path.join(dir, "docs", "concepts"), { recursive : true });
    await writeFile(path.join(dir, "docs", "index.mdx"), "---\ntitle: Overview\ndescription: The start.\norder: 1\n---\nText");
    await writeFile(path.join(dir, "docs", "concepts", "rules.mdx"), "---\ntitle: Context rules\ndescription: \"\"\norder: 2\n---\nText");
    await writeFile(path.join(dir, "docs", "concepts", "index.mdx"), "---\ntitle: Concepts\ndescription: All of them.\norder: 3\n---\nText");
    return dir;
}

describe("static routes", () => {
    it("gives the content pages the paths and the titles of the content registry, in path order", async () => {
        expect(await contentRoutes(await contentDir())).toEqual([
            { path : "docs", title : "Overview – async-browser-context", heading : "Overview", description : "The start.", section : "Docs", crumb : "Docs", file : "docs/index.mdx" },
            { path : "docs/concepts", title : "Concepts – async-browser-context", heading : "Concepts", description : "All of them.", section : "Docs", file : "docs/concepts/index.mdx" },
            { path : "docs/concepts/rules", title : "Context rules – async-browser-context", heading : "Context rules", section : "Docs", file : "docs/concepts/rules.mdx" },
        ]);
    });

    it("finds a new MDX file with no other change", async () => {
        const dir = await contentDir();
        await mkdir(path.join(dir, "explore"), { recursive : true });
        await writeFile(path.join(dir, "explore", "debugger.mdx"), "---\ntitle: Context debugger\ndescription: D.\norder: 1\n---\nText");
        expect((await contentRoutes(dir)).map(route => route.path)).toContain("explore/debugger");
    });

    it("tells search engines not to index a draft and a page with a frontmatter problem, as the content registry does", async () => {
        const dir = await contentDir();
        await writeFile(path.join(dir, "docs", "draft.mdx"), "---\ntitle: Draft\ndescription: D.\norder: 4\nstatus: draft\n---\nText");
        await writeFile(path.join(dir, "docs", "no-title.mdx"), "---\ndescription: D.\norder: 5\n---\nText");
        const routes = await contentRoutes(dir);
        expect(routes.find(route => route.path === "docs/draft")).toMatchObject({ noindex : true, heading : "Draft" });
        expect(routes.find(route => route.path === "docs/no-title")).toMatchObject({ noindex : true, heading : "No title" });
        expect(routes.find(route => route.path === "docs")?.noindex).toBeUndefined();
    });

    it("takes the home route from the title and the description of index.html", () => {
        expect(homeRoute(TEMPLATE)).toEqual({
            path : "",
            title : "async-browser-context: AsyncLocalStorage for browsers",
            heading : "AsyncLocalStorage for browsers",
            description : "The site & more.",
        });
        expect(homeRoute("<title>Only a name</title>").heading).toBe("Only a name");
        expect(homeRoute("<title>A &mdash; B &#8211; C &#x2014; D&nbsp;E</title>").title).toBe("A — B – C — D E");
    });

    it("lists the home page first, then the content pages", async () => {
        const routes = await siteRoutes(TEMPLATE, await contentDir());
        expect(routes.map(route => route.path)).toEqual(["", "docs", "docs/concepts", "docs/concepts/rules"]);
    });

    it("sends a folder without a page to its first page in reading order", async () => {
        const dir = await contentDir();
        await mkdir(path.join(dir, "docs", "guides"), { recursive : true });
        await mkdir(path.join(dir, "explore", "deep", "er"), { recursive : true });
        await writeFile(path.join(dir, "docs", "guides", "b.mdx"), "---\ntitle: B guide\ndescription: D.\norder: 30\n---\nText");
        await writeFile(path.join(dir, "docs", "guides", "a.mdx"), "---\ntitle: A guide\ndescription: D.\norder: 31\n---\nText");
        await writeFile(path.join(dir, "explore", "deep", "er", "page.mdx"), "---\ntitle: Deep page\ndescription: D.\norder: 1\n---\nText");
        const redirects = folderRedirects(await readingRoutes(dir));
        expect(redirects.map(redirect => [redirect.path, redirect.target.path])).toEqual([
            ["docs/guides", "docs/guides/b"],
            ["explore", "explore/deep/er/page"],
            ["explore/deep", "explore/deep/er/page"],
            ["explore/deep/er", "explore/deep/er/page"],
        ]);
        const [guides] = redirects;
        if (guides === undefined) throw new Error("No redirect");
        const html = redirectHtml(guides.target, { href : "/Repo/docs/guides/b", canonical : "https://owner.github.io/Repo/docs/guides/b" });
        expect(html).toContain(`<meta http-equiv="refresh" content="0; url=/Repo/docs/guides/b" />`);
        expect(html).toContain(`<link rel="canonical" href="https://owner.github.io/Repo/docs/guides/b" />`);
        expect(html).toContain(`<meta name="robots" content="noindex" />`);
        expect(html).toContain(`<a href="/Repo/docs/guides/b">B guide</a>`);
    });

    // The build writes the pages into a temporary folder, thus the test reads the files that GitHub Pages serves.
    it("writes the redirect of each folder without a page, and the 404 page, with no code of this site", async () => {
        const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
        const outDir = await mkdtemp(path.join(tmpdir(), "abc-build-"));
        folders.push(outDir);
        await writeFile(path.join(outDir, "index.html"), TEMPLATE);
        const plugin = staticSitePlugin({ ...STATIC_SITE, env : { SITE_PRERENDER : "0" } });
        plugin.configResolved({ root, base : "/Repo/", build : { outDir }, logger : { info : () => {}, warn : () => {} } });
        await plugin.writeBundle();
        const redirects = folderRedirects(await readingRoutes(path.join(root, "content")));
        expect(redirects.map(redirect => redirect.path)).toContain("docs/concepts");
        for (const { path : folder, target } of redirects) {
            for (const file of [`${folder}.html`, `${folder}/index.html`]) {
                expect(await readFile(path.join(outDir, file), "utf8"), file).toContain(`<meta http-equiv="refresh" content="0; url=/Repo/${target.path}" />`);
            }
        }
        const missing = await readFile(path.join(outDir, "404.html"), "utf8");
        expect(missing).toContain("<title>Page not found – async-browser-context</title>");
        expect(missing).toContain("<meta name=\"robots\" content=\"noindex\" />");
        expect(missing).not.toContain("name=\"description\"");
        expect(STATIC_SITE.done).toBeUndefined();
    }, 20_000);
});

describe("static site", () => {
    const rootPackage = { description : "The library.", homepage : "https://owner.github.io/Repo/", license : "MIT", version : "1.2.3", author : "A. Author" };
    const site = siteFacts(rootPackage, undefined);
    const home : SiteRoute = homeRoute(TEMPLATE);
    const docs : SiteRoute = { path : "docs", title : "Overview – async-browser-context", heading : "Overview", section : "Docs", crumb : "Docs" };
    const rules : SiteRoute = { path : "docs/concepts/rules", title : "Context rules – async-browser-context", heading : "Context rules", section : "Docs" };
    const draft : SiteRoute = { path : "docs/draft", title : "Draft – async-browser-context", heading : "Draft", section : "Docs", noindex : true };
    const routes = [home, docs, rules, draft];
    const tags = (route : SiteRoute, images = true) : string => headTags(route, routes, site, siteHeadOptions("Fallback.", images));
    const jsonLd = (text : string) : unknown => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(text)?.[1] ?? "null");

    it("takes the facts of the site from the root package.json, and SITE_URL before the home page", () => {
        expect(site).toMatchObject({ url : "https://owner.github.io/Repo/", name : "async-browser-context", softwareDescription : "The library.", version : "1.2.3", author : "A. Author" });
        expect(siteFacts(rootPackage, "https://example.com/docs").url).toBe("https://example.com/docs/");
        expect(siteFacts({}, undefined)).toMatchObject({ url : "http://localhost/", license : "MIT" });
    });

    it("gives the library the platforms browsers and Node.js", () => {
        expect(JSON.stringify(jsonLd(tags(home)))).toContain(`"runtimePlatform":["Web browsers","Node.js"]`);
    });

    it("gives a content page its section, the name of its section in the breadcrumbs and the text alternative of its image", () => {
        const text = tags(rules);
        expect(text).toContain(`<meta property="article:section" content="Docs" />`);
        expect(text).toContain(`<meta property="og:image:alt" content="Context rules, a page of the async-browser-context site. A tree of context frames on graph paper." />`);
        expect(JSON.stringify(jsonLd(text))).toContain(`"itemListElement":[{"@type":"ListItem","position":1,"name":"async-browser-context","item":"https://owner.github.io/Repo/"},{"@type":"ListItem","position":2,"name":"Docs"`);
    });

    it("tells search engines not to index a draft", () => {
        expect(tags(draft)).toContain(`<meta name="robots" content="noindex" />`);
        expect(tags(rules)).not.toContain("robots");
    });

    it("names no image when the build makes no images", () => {
        const text = tags(rules, false);
        expect(text).not.toContain("og:image");
        expect(text).toContain(`<meta name="twitter:card" content="summary" />`);
    });

    it("keeps the motion setting of the system and the custom properties in the prerender", () => {
        expect(STATIC_SITE.prerender).toMatchObject({ loadingSelector : "[data-loading]", reducedMotion : false, keepCustomProperties : true });
    });

    it("finds each color of styles/tokens.css one time", async () => {
        const tokens = colorTokens(await readFile(new URL("../src/styles/tokens.css", import.meta.url), "utf8"));
        expect(tokens).toContainEqual(["#2a78d6", "--series-1"]);
        expect(tokens).toContainEqual(["#2346c4", "--color-accent"]);
        expect(new Set(tokens.map(([color]) => color)).size).toBe(tokens.length);
    });

    // The app finds the HTML of the build through this attribute (refer to `src/app/prerender-handoff.ts`).
    it("marks a prerendered page with the attribute that the app reads", () => {
        expect(APP_PRERENDERED_ATTRIBUTE).toBe(PRERENDERED_ATTRIBUTE);
    });
});
