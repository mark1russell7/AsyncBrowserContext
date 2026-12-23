import path from "node:path";
import { sectionLabel } from "@mark1russell7/site-pages";
import { readPageTrees, searchEntry, type SearchEntry, type SearchIndex } from "@mark1russell7/site-pages/mdx";
import { readContentFiles, type ContentFile } from "./content-files.ts";
import { pageProcessor } from "./mdx-pipeline.ts";

/** This function makes the search entry of each page that is not a draft (refer to `ContentFile.draft`). */
async function entriesOf(files : readonly ContentFile[]) : Promise<SearchEntry[]> {
    const pages = files.filter(page => !page.draft);
    const facts = pages.map(({ route, section, meta }) => ({ path : route, section : sectionLabel(section), title : meta.title, description : meta.description }));
    const sources = pages.map(({ source, file }) => ({ source, path : file }));
    return await readPageTrees(pageProcessor, sources, (tree, index) => searchEntry(facts[index]!, tree));
}

/**
 * This function makes the search index of all the MDX pages in `contentDir`.
 * It compiles each page as the site does, so the headings have the IDs and the
 * text of the table of contents.
 */
export async function buildSearchIndex(contentDir : string) : Promise<SearchEntry[]> {
    return await entriesOf(await readContentFiles(contentDir));
}

/** The search index for `searchIndexPlugin`: the entries of the site in `root`, and the files that they come from. */
export async function siteSearchIndex(root : string) : Promise<SearchIndex> {
    const contentDir = path.join(root, "content");
    const files = await readContentFiles(contentDir);
    return { entries : await entriesOf(files), files : files.map(({ file }) => path.join(contentDir, file)) };
}
