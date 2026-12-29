import path from "node:path";
import { contentSearchIndex, type SearchIndex } from "@mark1russell7/site-pages/mdx";
import { pageProcessor } from "./mdx-plugin.ts";

/** The search index for `searchIndexPlugin`: the entries of the site in `root`, and the files that they come from. Drafts are not in the entries. */
export function siteSearchIndex(root : string) : Promise<SearchIndex> {
    return contentSearchIndex(path.join(root, "content"), pageProcessor);
}
