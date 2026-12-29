import { CODE_LANGUAGES, CODE_THEMES, codeTokenLines, type CodeToken } from "@mark1russell7/site-pages/mdx";
import { createHighlighter, type BundledLanguage, type Highlighter } from "shiki";

let highlighter : Promise<Highlighter> | undefined;

/** This function gives the one highlighter of the build. Shiki loads the grammars and the themes one time. */
export function getHighlighter() : Promise<Highlighter> {
    highlighter ??= createHighlighter({ themes : Object.values(CODE_THEMES), langs : [...CODE_LANGUAGES] });
    return highlighter;
}

/** This function gives the tokens of each line of `code`. The site shows them without Shiki in the browser. */
export async function highlightLines(code : string, lang : BundledLanguage = "javascript") : Promise<CodeToken[][]> {
    const shiki = await getHighlighter();
    return codeTokenLines(shiki.codeToTokensWithThemes(code, { lang, themes : CODE_THEMES }));
}
