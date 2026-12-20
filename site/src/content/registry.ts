// The build also imports this module (refer to tooling/content-files.ts and tooling/static-routes.ts).
import { folderLabel, type ContentPage, type ContentRegistry } from "@mark1russell7/site-pages/react";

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

function lastSegment(file : string) : string {
    const segments = file.split("/");
    const last = segments[segments.length - 1] ?? file;
    return last === "index" ? (segments[segments.length - 2] ?? last) : last;
}

/**
 * The title of a page without a valid title: "concepts/event-loop" → "Event loop", "monitors/index" → "Monitors".
 * The content registry of site-pages gives the same title. The build reads the pages without the registry, so it uses this function.
 */
export function fallbackTitle(file : string) : string {
    return folderLabel(lastSegment(file));
}
