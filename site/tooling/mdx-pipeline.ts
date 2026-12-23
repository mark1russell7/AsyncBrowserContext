import { remarkMermaid, type MdxProcessor, type TreeNode } from "@mark1russell7/site-pages/mdx";
import { createProcessor, type ProcessorOptions } from "@mdx-js/mdx";
import rehypeSlug from "rehype-slug";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";

/**
 * The remark plugins of the pages (refer to `mdx-plugin.ts`). The search
 * index uses the same plugins, so it sees the same tree as the page.
 */
export const REMARK_PLUGINS : NonNullable<ProcessorOptions["remarkPlugins"]> = [
    remarkFrontmatter,
    [remarkMdxFrontmatter, { name : "frontmatter" }],
    remarkGfm,
    remarkMermaid,
];

/**
 * This function makes the MDX compiler of the search index, with the remark
 * plugins of the pages and `rehype-slug`. `readPageTrees` gives the last
 * plugin, which reads the HTML tree. Thus the headings have the IDs and the
 * text of the page.
 */
export function pageProcessor(lastRehypePlugin : () => (tree : TreeNode) => void) : MdxProcessor {
    return createProcessor({ remarkPlugins : REMARK_PLUGINS, rehypePlugins : [rehypeSlug, lastRehypePlugin] });
}
