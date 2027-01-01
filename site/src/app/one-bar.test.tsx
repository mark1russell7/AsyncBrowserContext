import { createMemoryPreferenceStore } from "@mark1russell7/site-pages/react";
import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { siteContent } from "../content/site-content";
import { createMemoryDataSource } from "../data/source";
import type { SiteDataMap } from "../data/types";
import { RootLayout } from "./RootLayout";
import { siteSections } from "./sections";
import { SiteProviders } from "./SiteProviders";

/** This function gives the HTML of the frame of a page, with a small page in it. */
function frameHtml() : string {
    const router = createMemoryRouter([{ path : "/", Component : RootLayout, children : [{ index : true, element : <h1>The page</h1> }] }]);
    return renderToString(
        <SiteProviders
            services={{
                sections : siteSections,
                content : siteContent,
                data : createMemoryDataSource({} as SiteDataMap),
                preferences : createMemoryPreferenceStore(),
            }}
        >
            <RouterProvider router={router} />
        </SiteProviders>,
    );
}

// The build writes the shared site bar above the frame. A header of the frame outside `main` is a second bar.
describe("the frame of a page", () => {
    const html = frameHtml();
    const start = html.indexOf("<main");
    const end = html.indexOf("</main>");
    const main = html.slice(start, end);

    it("has no bar of its own outside the main part", () => {
        expect(start).toBeGreaterThan(-1);
        expect(end).toBeGreaterThan(start);
        expect(html.slice(0, start) + html.slice(end)).not.toMatch(/<header\b|role="banner"/);
    });

    it("has the links to the sections, the search and the theme button in the main part, before the content", () => {
        const links = main.slice(0, main.indexOf("<h1"));
        for (const section of siteSections.filter(({ path }) => path !== "/")) expect(links).toContain(`>${section.label}</a>`);
        expect(links).toContain("sp-search-button");
        expect(links).toContain("sp-theme-toggle");
    });

    it("starts the main part with a skip link that goes past the links to the sections", () => {
        const target = /^<main[^>]*><a[^>]* href="#([\w-]+)"/.exec(main)?.[1];
        expect(target).toBeDefined();
        expect(main.indexOf(`id="${target}"`)).toBeGreaterThan(main.indexOf("</nav>"));
        expect(main.indexOf(`id="${target}"`)).toBeLessThan(main.indexOf("<h1"));
    });
});
