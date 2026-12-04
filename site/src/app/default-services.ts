import { createBrowserPreferenceStore } from "@mark1russell7/site-pages/react";
import { siteContent } from "../content/site-content";
import { createHttpDataSource } from "../data/source";
import { siteSections } from "./sections";
import type { SiteServices } from "./SiteProviders";

/** The services of the real site. */
export function createDefaultServices() : SiteServices {
    return {
        sections : siteSections,
        content : siteContent,
        data : createHttpDataSource(import.meta.env.BASE_URL),
        preferences : createBrowserPreferenceStore(),
    };
}
