// The build also imports this module (refer to tooling/static-routes.ts).
import type { ContentPage, ContentRegistry } from "@mark1russell7/site-pages/react";

/**
 * The first page in reading order below a folder of a section. For example,
 * the folder "concepts" gives the first page of the group "concepts", and the
 * folder "" gives the first page of the section. A folder without a page of
 * its own sends the reader to this page.
 */
export function firstPageBelow<M>(registry : ContentRegistry<M>, section : string, folder : string) : ContentPage<M> | undefined {
    const prefix = folder === "" ? "" : `${folder}/`;
    return registry.pages(section).find(page => page.slug !== folder && page.slug.startsWith(prefix));
}
