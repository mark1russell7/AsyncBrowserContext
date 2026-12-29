import { mdxPagePlugin, mdxPlugins, type MdxProcessor, type TreeNode } from "@mark1russell7/site-pages/mdx";
import { createProcessor } from "@mdx-js/mdx";
import mdx from "@mdx-js/rollup";
import rehypeShiki from "@shikijs/rehype";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";

/** The plugins of the pages. `mdxPlugins` of `@mark1russell7/site-pages` gives their order and their options. This site gives only their versions. */
const plugins = mdxPlugins({ remarkFrontmatter, remarkMdxFrontmatter, remarkGfm, rehypeSlug, rehypeAutolinkHeadings, rehypeShiki });

/**
 * This function makes the MDX compiler of the search index. `readPageTrees`
 * gives the last plugin, which reads the HTML tree. The headings have the IDs
 * and the text of the page.
 */
export function pageProcessor(lastRehypePlugin : () => (tree : TreeNode) => void) : MdxProcessor {
    return createProcessor(plugins.treeOptions(lastRehypePlugin));
}

/**
 * This plugin compiles `.mdx` pages. Each page module exports:
 * - `default`: the page component
 * - `frontmatter`: the YAML frontmatter
 * - `toc`: the `h2` and `h3` headings
 *
 * The plugin around the compiler is `mdxPagePlugin` of
 * `@mark1russell7/site-pages`. It skips `page.mdx?frontmatter` requests,
 * which `mdxFrontmatterPlugin` serves.
 */
export function mdxPlugin() : ReturnType<typeof mdxPagePlugin> {
    return mdxPagePlugin(mdx({ remarkPlugins : plugins.remarkPlugins, rehypePlugins : plugins.rehypePlugins }));
}
