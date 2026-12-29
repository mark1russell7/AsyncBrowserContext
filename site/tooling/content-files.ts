import type { ContentFile } from "@mark1russell7/site-pages/mdx";
import { createContentRegistry } from "@mark1russell7/site-pages/react";
import type { ContentRegistry } from "../src/content/types.ts";

/**
 * The content registry of the app, made from the files that the build read.
 * The build uses it for the reading order of the pages. It cannot load a page.
 */
export function contentRegistryOf(pages : readonly ContentFile[]) : ContentRegistry {
    const entries = pages.map(page => ({
        key : page.file,
        frontmatter : page.frontmatter,
        load : () => Promise.reject(new Error(`The build does not load the page ${page.file}.`)),
    }));
    return createContentRegistry(entries, { sourceRoot : "site/content" });
}
