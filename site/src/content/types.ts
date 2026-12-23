import type {
    ContentEntry as KitContentEntry,
    ContentPage as KitContentPage,
    ContentRegistry as KitContentRegistry,
    TocEntry,
} from "@mark1russell7/site-pages/react";
import type { MDXComponents } from "mdx/types";
import type { ComponentType } from "react";

export type { PageMeta, TocEntry } from "@mark1russell7/site-pages/react";

export type MdxPageProps = {
    components? : MDXComponents;
};

/** The exports of a compiled MDX page. `rehypeExportToc` of `@mark1russell7/site-pages/mdx` exports the table of contents as `toc`. */
export type ContentModule = {
    default : ComponentType<MdxPageProps>;
    toc? : readonly TocEntry[];
    frontmatter? : unknown;
};

/** One `.mdx` file, as a content source gives it to the registry. */
export type ContentEntry = KitContentEntry<ContentModule>;

/** One content page of the site. */
export type ContentPage = KitContentPage<ContentModule>;

/** Read access to the content pages. Components use this type, not the file source. */
export type ContentRegistry = KitContentRegistry<ContentModule>;
