/**
 * The pages of the site and the options of the static site plugin of `@mark1russell7/site-pages`. After the build, the
 * plugin writes an HTML file for each route, `404.html`, the Open Graph images in `og/`, the redirect of each folder without a page and `sitemap.xml`.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import {
    colorTokens,
    folderRedirects,
    headTags,
    homeRoute as templateHomeRoute,
    ogImageFile,
    resolveSiteUrl,
    routeUrl,
    sectionLabel,
    siteFonts,
    type HeadOptions,
    type PrerenderBrowser,
    type SiteFacts,
    type SitemapEntry,
    type StaticRoute,
    type StaticSiteBuild,
    type StaticSiteOptions,
    type StaticSitePages,
    type StaticSiteResult,
} from "@mark1russell7/site-pages";
import { readContentFiles, type ContentFile } from "@mark1russell7/site-pages/mdx";
import { REPOSITORY_URL, SITE_NAME, SITE_TAGLINE } from "../src/app/site.ts";
import { LOADING_SELECTOR } from "../src/lib/readiness.ts";
import { contentRegistryOf } from "./content-files.ts";
import { gitLastModified, newestDate } from "./lastmod.ts";
import { ogCard, ogImageAlt, ogImageHtml } from "./og-image.ts";

/** One page that the build writes as its own HTML file. */
export type SiteRoute = StaticRoute & {
    /** The MDX file of a content page, relative to the content folder, for example "docs/concepts/rules.mdx". */
    readonly file? : string;
};

/**
 * The static route of a content page. The section is the label of the first folder. A section page (one segment) has
 * the name of its section in the breadcrumbs. Search engines do not index a draft (refer to `ContentFile.draft`).
 */
function contentRoute(page : ContentFile) : SiteRoute {
    const segments = page.route.split("/");
    return {
        path : page.route,
        title : `${page.meta.title} – ${SITE_NAME}`,
        heading : page.meta.title,
        ...(page.meta.description === "" ? {} : { description : page.meta.description }),
        section : sectionLabel(segments[0] ?? ""),
        ...(segments.length === 1 ? { crumb : sectionLabel(page.route) } : {}),
        ...(page.draft ? { noindex : true } : {}),
        file : page.file,
    };
}

/**
 * This function gives the routes of the content pages, as the content
 * registry gives them: "docs/index.mdx" is "docs", and
 * "docs/concepts/rules.mdx" is "docs/concepts/rules". The title is
 * the title in the frontmatter, as the page shows it.
 */
export async function contentRoutes(contentDir : string) : Promise<SiteRoute[]> {
    return (await readContentFiles(contentDir)).map(contentRoute).sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * The route of the home page. The title and the description come from
 * `index.html`, because the home page uses them too. The heading is the text
 * after the first colon of the title, or the full title.
 */
export function homeRoute(template : string) : SiteRoute {
    return templateHomeRoute(template, { fallbackTitle : SITE_NAME });
}

/** Every page of the site: the home page, then each content page in path order. New MDX files add routes. */
export async function siteRoutes(template : string, contentDir : string) : Promise<SiteRoute[]> {
    return [homeRoute(template), ...await contentRoutes(contentDir)];
}

/**
 * This function gives the routes of the content pages in the reading order of the content registry. The plugin sends a
 * folder without a page of its own, for example "docs/concepts", to the first route below it. The app shows the same
 * page for the folder (refer to `firstPageBelow`).
 */
export async function readingRoutes(contentDir : string) : Promise<SiteRoute[]> {
    const pages = await readContentFiles(contentDir);
    const registry = contentRegistryOf(pages);
    const routes = new Map(pages.map(page => [page.route, contentRoute(page)]));
    const sections = [...new Set(pages.map(page => page.section))];
    return sections.flatMap(section => registry.pages(section)).flatMap(page => routes.get(page.path.slice(1)) ?? []);
}

/** The files of the home page, relative to the site folder. The newest commit of these files gives the date of the home page in the sitemap. */
const HOME_SOURCES = ["index.html", "src/home"];

/** The fields of the root `package.json` that the site reads. */
export type RootPackage = { description? : string; homepage? : string; license? : string; version? : string; author? : string };

/** The facts of the site. `SITE_URL` sets the absolute URL of the site. Without it, the URL is the home page of the root package. */
export function siteFacts(rootPackage : RootPackage, siteUrl : string | undefined) : SiteFacts {
    return {
        url : resolveSiteUrl(siteUrl, rootPackage.homepage ?? "http://localhost/"),
        name : SITE_NAME,
        softwareDescription : rootPackage.description ?? SITE_TAGLINE,
        repository : REPOSITORY_URL,
        license : rootPackage.license ?? "MIT",
        ...(rootPackage.version === undefined ? {} : { version : rootPackage.version }),
        ...(rootPackage.author === undefined ? {} : { author : rootPackage.author }),
    };
}

/** The options of the head tags. `images` is false when the build makes no Open Graph images. The library operates in browsers and in Node.js. */
export function siteHeadOptions(fallbackDescription : string, images : boolean) : HeadOptions {
    return { fallbackDescription, images, imageAlt : ogImageAlt, runtimePlatforms : ["Web browsers", "Node.js"] };
}

async function launchChromium() : Promise<PrerenderBrowser & { close() : Promise<unknown> }> {
    const { chromium } = await import("playwright");
    try {
        return await chromium.launch();
    } catch (error) {
        throw new Error([
            "The site build renders each page in Chromium, but Chromium did not start.",
            "Install it with \"pnpm exec playwright install chromium\", or set SITE_PRERENDER=0 to build without prerendered pages.",
            error instanceof Error ? error.message : String(error),
        ].join("\n"));
    }
}

/** This function gives the facts, the routes, the color tokens, the head tags and the Open Graph images of one build. */
async function sitePages(build : StaticSiteBuild) : Promise<StaticSitePages> {
    const rootPackage = JSON.parse(await readFile(path.resolve(build.root, "..", "package.json"), "utf8")) as RootPackage;
    const site = siteFacts(rootPackage, build.env["SITE_URL"]);
    const routes = await siteRoutes(build.template, path.join(build.root, "content"));
    const fallbackDescription = homeRoute(build.template).description ?? SITE_TAGLINE;
    const tokens = colorTokens(await readFile(path.join(build.root, "src", "styles", "tokens.css"), "utf8"));
    return {
        site,
        routes,
        tokens,
        head : (route, { images }) => headTags(route, routes, site, siteHeadOptions(fallbackDescription, images)),
        images : async () => {
            const fonts = await siteFonts(build.root);
            return { jobs : routes.map(route => ({ file : ogImageFile(route), html : ogImageHtml(ogCard(route, site, fallbackDescription), fonts) })) };
        },
    };
}

/** The sitemap has each page that is not a draft. The date of each page is the date of the last commit of its source. A shallow clone has no dates. */
function sitemapEntries(result : StaticSiteResult) : SitemapEntry[] {
    const routes : readonly SiteRoute[] = result.routes;
    const lastModified = gitLastModified(result.root, ["content", ...HOME_SOURCES]);
    if (lastModified.problem !== undefined) result.warn(`The sitemap has no <lastmod> dates: ${lastModified.problem}.`);
    return routes.filter(route => route.noindex !== true).map(route => ({
        url : routeUrl(result.site.url, route.path),
        lastmod : newestDate(lastModified.dates, route.file === undefined ? HOME_SOURCES : [`content/${route.file}`]),
    }));
}

/**
 * The options of the static site plugin. `404.html` is the app with an empty root element. For an unknown path,
 * GitHub Pages serves this file, and the router shows the page. The app replaces the prerendered HTML with no flash
 * (refer to `src/app/prerender-handoff.ts`). `SITE_PRERENDER=0` builds without Chromium: no page HTML and no images.
 */
export const STATIC_SITE : StaticSiteOptions = {
    name : "abc-site:static-site",
    pages : sitePages,
    launch : launchChromium,
    prerender : {
        loadingSelector : LOADING_SELECTOR,
        // With reduced motion, the debugger of the home page shows its last step. The pages keep the motion setting of the system.
        reducedMotion : false,
        // A custom property keeps its value: it holds a fixed color for one theme, for example the colors of the code.
        keepCustomProperties : true,
    },
    sitemap : { indent : "    ", entries : sitemapEntries },
    redirects : async result => folderRedirects(await readingRoutes(path.join(result.root, "content"))),
};
